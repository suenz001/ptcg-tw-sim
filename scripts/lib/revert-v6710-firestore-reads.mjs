// v6.710 歷史守衛的精確還原，逐區塊回到 v6.709（工具產生：比對 BASE blob 與本版，當場驗證可逐位元還原）。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6711IfPresent } from './revert-v6711-game-fast-hit.mjs';   // ⭐v6.711：先還原更新的一版（直接呼叫本函式的守衛也拿得到 v6.710 的原文）

export const V6710_PAIRS = {
 "firestore.rules": [
  [
   "      // create：任何人（含未登入）可送，content 字串長度 1~5000\n      // v6.710：createdAt 必須是伺服器時間（serverTimestamp）、不可夾帶回覆欄位\n      //   ⇒ 後台依 createdAt 分頁、依 reply 統計未回覆數時不會被偽造的型別打亂（審查 P2-1／P2-3）。\n      //   ⚠ 改 rules 要另外到 Firebase Console 按「發布」（或 firebase deploy --only firestore:rules），跑 bat 不會帶上去。\n      allow create: if request.resource.data.content is string\n",
   "      // create：任何人（含未登入）可送，content 字串長度 1~5000\n      allow create: if request.resource.data.content is string\n"
  ],
  [
   "                    && request.resource.data.content.size() > 0\n                    && request.resource.data.content.size() <= 5000\n                    && request.resource.data.createdAt == request.time\n                    && !('reply' in request.resource.data)\n                    && !('repliedAt' in request.resource.data)\n                    && !('repliedBy' in request.resource.data);\n      // v2.53：update / delete 限 admin（admin 用後台 /admin/feedbacks 加 reply）\n",
   "                    && request.resource.data.content.size() > 0\n                    && request.resource.data.content.size() <= 5000;\n      // v2.53：update / delete 限 admin（admin 用後台 /admin/feedbacks 加 reply）\n"
  ]
 ],
 "oracle-admin/admin.html": [
  [
   "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG Oracle Admin v1.95</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n",
   "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG Oracle Admin v1.94</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n"
  ],
  [
   "  <header>\n    <h1>🛠️ PTCG Oracle Admin <span class=\"small\">v1.95</span></h1>\n    <div class=\"header-actions\">\n",
   "  <header>\n    <h1>🛠️ PTCG Oracle Admin <span class=\"small\">v1.94</span></h1>\n    <div class=\"header-actions\">\n"
  ],
  [
   "\n    <div class=\"stat-section-label\">💬 意見回饋</div>\n    ${fbk.enabled === false || fbk.error ? `<div class=\"empty\">${fbk.error || 'Firebase feedbacks 未初始化'}</div>` : `\n",
   "\n    <div class=\"stat-section-label\">💬 意見回饋${fbk.unrepliedAt ? '<span style=\"font-weight:400;font-size:.78rem;color:#9aa3b0;margin-left:8px;\">未回覆數資料時間 ' + new Date(fbk.unrepliedAt).toLocaleString('zh-TW') + '（最多 5 分鐘更新一次；意見總數／24h 新增仍為即時值）</span>' : ''}</div>\n    ${fbk.enabled === false || fbk.error ? `<div class=\"empty\">${fbk.error || 'Firebase feedbacks 未初始化'}</div>` : `\n"
  ],
  [
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.710';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.709';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
  ],
  [
   "// ── Tab: Feedback (v0.4 with reply + delete) ─────────────────────\n// >>> v195-feedback-paging\n// ⭐v1.95（v6.710，server v2.00）Firestore 讀取降載：意見回饋改成伺服器游標分頁，一次只讀一頁 10 則。\n//   舊版一次讀回全部（最多 2,000 則）再在瀏覽器裡分頁；現在每翻一頁才讀那一頁。\n//   總數與未回覆數由伺服器用 count() 算（第一頁一起回），不再數瀏覽器裡的列表。\n//   ⚠ 游標分頁只能一頁一頁往後翻；「上一頁」靠記住每一頁的起點游標。不提供「最後一頁」（要讀完全部才知道在哪）。\n//   ⚠ 伺服器還是舊版（回應沒有 paged）⇒ 照舊在瀏覽器裡分頁，行為與 v1.94 相同。\nlet feedbackList = [];       // 目前這一頁（新伺服器）／全部（舊伺服器）\nlet feedbackSrv = null;      // { paged, counts, hasMore, next } 或 { at, truncated }（舊伺服器）\nlet feedbackPage = 1;\n",
   "// ── Tab: Feedback (v0.4 with reply + delete) ─────────────────────\nlet feedbackList = [];\nlet feedbackSrv = null;   // v6.272: { at, truncated }；null＝舊伺服器（不標示，行為同 v6.271）\n// v1.13: 意見回饋分頁 — 一次只顯示最新 10 則 + 翻頁（歷史累積多 + email 反查時加速）\nlet feedbackPage = 1;\n"
  ],
  [
   "let feedbackPage = 1;\nlet feedbackCursors = [null];  // feedbackCursors[i]＝第 i+1 頁的起點游標（第一頁是 null）\nlet feedbackCounts = null;     // { total, unreplied }（新伺服器第一頁帶回）\nlet feedbackLoadSeq = 0;\nlet feedbackRetrying = false;  // 這一次讀取是「失敗退回第一頁」的重讀（保留提示）\nlet feedbackNotice = '';       // 翻頁失敗退回第一頁時的提示（下一次讀取開始才清掉）\nconst FEEDBACK_PAGE_SIZE = 10;\n",
   "let feedbackPage = 1;\nconst FEEDBACK_PAGE_SIZE = 10;\n"
  ],
  [
   "const fbEmailCache = {};\nfunction feedbackUrl(page) {\n  const cur = feedbackCursors[page - 1] || null;\n  let u = '/api/admin/firebase/feedback?pageSize=' + FEEDBACK_PAGE_SIZE + '&withCounts=1';   // 每頁都帶總數／未回覆數（count()，約 2 次讀取），回覆後立刻正確\n  if (cur) u += '&afterId=' + encodeURIComponent(cur.id) + '&afterAt=' + encodeURIComponent(cur.at == null ? '' : String(cur.at));\n  return u;\n}\nasync function loadFeedback(resetPage = true) {\n",
   "const fbEmailCache = {};\nasync function loadFeedback(resetPage = true) {\n"
  ],
  [
   "  const el = document.getElementById('tab-feedback');\n  if (resetPage) { feedbackPage = 1; feedbackCursors = [null]; }\n  if (!feedbackRetrying) feedbackNotice = '';   // 新的一次讀取才清提示（查到 email 重畫時不會蓋掉）\n  feedbackRetrying = false;\n  const seq = ++feedbackLoadSeq;\n  el.innerHTML = '<h2>💬 意見回饋</h2><div class=\"empty\">Loading…</div>';\n",
   "  const el = document.getElementById('tab-feedback');\n  el.innerHTML = '<h2>💬 意見回饋</h2><div class=\"empty\">Loading…</div>';\n"
  ],
  [
   "  el.innerHTML = '<h2>💬 意見回饋</h2><div class=\"empty\">Loading…</div>';\n  const data = await api(feedbackUrl(feedbackPage));\n  if (seq !== feedbackLoadSeq) return;   // 翻頁連點：只畫最後一次\n  if (!data || data.error) {\n    // 游標那一頁讀不到（例如剛好被刪）⇒ 回第一頁重讀一次\n    if (feedbackPage > 1) {\n      // api() 對非 2xx 回 { error: 原始回應文字 } ⇒ 先試著取出 JSON 裡的 error\n      let why = data?.error || 'unknown';\n      try { const j = JSON.parse(why); if (j && typeof j.error === 'string') why = j.error; } catch { /* 不是 JSON 就原樣 */ }\n      feedbackNotice = '⚠ 第 ' + feedbackPage + ' 頁讀取失敗（' + why + '），已回到第一頁。';\n      feedbackPage = 1; feedbackCursors = [null]; feedbackRetrying = true; return loadFeedback(false);\n    }\n    el.innerHTML = '<div class=\"empty\">Error: ' + (data?.error || 'unknown') + '</div>'; return;\n  }\n  feedbackList = data.feedback || [];   // 端點已依 createdAt desc 排序（最新在前）\n",
   "  el.innerHTML = '<h2>💬 意見回饋</h2><div class=\"empty\">Loading…</div>';\n  const data = await api('/api/admin/firebase/feedback');\n  if (!data || data.error) { el.innerHTML = '<div class=\"empty\">Error: ' + (data?.error || 'unknown') + '</div>'; return; }\n  feedbackList = data.feedback || [];   // 端點已依 createdAt desc 排序（最新在前）\n"
  ],
  [
   "  feedbackList = data.feedback || [];   // 端點已依 createdAt desc 排序（最新在前）\n  if (data.paged) {\n    feedbackSrv = { paged: true, hasMore: !!data.hasMore, next: data.next || null };\n    if (data.counts) feedbackCounts = data.counts;\n    feedbackCursors.length = feedbackPage;              // 丟掉後面舊的起點（資料可能變了）\n    if (data.hasMore && data.next) feedbackCursors[feedbackPage] = data.next;\n    // 這一頁空了（例如最後一則被刪）而且不是第一頁 ⇒ 退回上一頁\n    if (!feedbackList.length && feedbackPage > 1) { feedbackPage -= 1; return loadFeedback(false); }\n  } else {\n    feedbackSrv = (data.at || data.cached) ? { at: data.at || null, truncated: !!data.truncated } : null;\n    feedbackCounts = null;\n  }\n  // v1.15: 直接渲染；email 由 renderFeedback 觸發「只查當前頁 10 個 uid」批次查詢（免載全量 users）\n",
   "  feedbackList = data.feedback || [];   // 端點已依 createdAt desc 排序（最新在前）\n  // v6.272：端點改走 5 分鐘快取（Firestore 讀取減量）⇒ 把資料時間與截斷狀態帶進畫面。\n  feedbackSrv = (data.at || data.cached) ? { at: data.at || null, truncated: !!data.truncated } : null;\n  if (resetPage) feedbackPage = 1;\n  // v1.15: 直接渲染；email 由 renderFeedback 觸發「只查當前頁 10 個 uid」批次查詢（免載全量 users）\n"
  ],
  [
   "function renderFeedback(el) {\n  const paged = !!(feedbackSrv && feedbackSrv.paged);\n  if (!feedbackList.length) { el.innerHTML = '<h2>💬 意見回饋</h2><div class=\"empty\">No feedback</div>'; return; }\n",
   "function renderFeedback(el) {\n  if (!feedbackList.length) { el.innerHTML = '<h2>💬 意見回饋</h2><div class=\"empty\">No feedback</div>'; return; }\n"
  ],
  [
   "  if (!feedbackList.length) { el.innerHTML = '<h2>💬 意見回饋</h2><div class=\"empty\">No feedback</div>'; return; }\n  let pageItems, pager, title;\n  if (paged) {\n    pageItems = feedbackList;\n    const c = feedbackCounts;\n    title = '💬 意見回饋（' + (c ? c.total : '?') + '，未回覆 ' + (c ? c.unreplied : '?') + '）';\n    const totalPages = c ? Math.max(1, Math.ceil(c.total / FEEDBACK_PAGE_SIZE)) : null;\n    pager = renderFeedbackPagerCursor(feedbackPage, totalPages, c ? c.total : null, feedbackSrv.hasMore);\n  } else {\n    const unreplied = feedbackList.filter(f => !f.reply).length;\n    const total = feedbackList.length;\n    const totalPages = Math.max(1, Math.ceil(total / FEEDBACK_PAGE_SIZE));\n    if (feedbackPage > totalPages) feedbackPage = totalPages;\n    if (feedbackPage < 1) feedbackPage = 1;\n    const start = (feedbackPage - 1) * FEEDBACK_PAGE_SIZE;\n    pageItems = feedbackList.slice(start, start + FEEDBACK_PAGE_SIZE);\n    title = '💬 意見回饋（' + total + '，未回覆 ' + unreplied + '）';\n    pager = renderFeedbackPager(feedbackPage, totalPages, total);\n  }\n  const notice = feedbackNotice ? '<div id=\"feedback-page-notice\" class=\"small\" style=\"color:#b45309;margin-bottom:6px;\">' + escapeHtml(feedbackNotice) + '</div>' : '';\n  const fbNote = notice + ((!paged && feedbackSrv) ? ('<div id=\"feedback-cache-note\" class=\"small\" style=\"color:#9aa3b0;margin-bottom:6px;\">'\n    + (feedbackSrv.at ? ('🕒 資料時間 ' + new Date(feedbackSrv.at).toLocaleString('zh-TW')) : '')\n    + (feedbackSrv.truncated ? ' <b style=\"color:#b45309\">⚠ 已達上限，這不是全部。</b>' : '')\n    + '</div>') : '');\n  el.innerHTML = `\n",
   "  if (!feedbackList.length) { el.innerHTML = '<h2>💬 意見回饋</h2><div class=\"empty\">No feedback</div>'; return; }\n  const unreplied = feedbackList.filter(f => !f.reply).length;\n  const total = feedbackList.length;\n  const totalPages = Math.max(1, Math.ceil(total / FEEDBACK_PAGE_SIZE));\n  // v1.13: clamp 頁碼（回覆/刪除後筆數變動仍安全）\n  if (feedbackPage > totalPages) feedbackPage = totalPages;\n  if (feedbackPage < 1) feedbackPage = 1;\n  const start = (feedbackPage - 1) * FEEDBACK_PAGE_SIZE;\n  const pageItems = feedbackList.slice(start, start + FEEDBACK_PAGE_SIZE);  // 只渲染當前頁 10 則\n  const pager = renderFeedbackPager(feedbackPage, totalPages, total);\n  // v6.272：資料時間與「有沒有被 2000 筆上限截斷」一定要看得見（絕不靜默截斷）。\n  const fbNote = feedbackSrv ? ('<div id=\"feedback-cache-note\" class=\"small\" style=\"color:#9aa3b0;margin-bottom:6px;\">'\n    + (feedbackSrv.at ? ('🕒 資料時間 ' + new Date(feedbackSrv.at).toLocaleString('zh-TW') + '（最多 5 分鐘更新一次；你送出回覆／刪除後會立刻重新讀）') : '')\n    + (feedbackSrv.truncated ? ' <b style=\"color:#b45309\">⚠ 已達 2000 筆上限，這不是全部。</b>' : '')\n    + '</div>') : '';\n  el.innerHTML = `\n"
  ],
  [
   "  el.innerHTML = `\n    <h2>${title}</h2>\n    ${fbNote}\n",
   "  el.innerHTML = `\n    <h2>💬 意見回饋（${total}，未回覆 ${unreplied}）</h2>\n    ${fbNote}\n"
  ],
  [
   "\n// v1.13: 意見回饋翻頁控制列（舊伺服器：瀏覽器內分頁）\nfunction renderFeedbackPager(page, totalPages, total) {\n",
   "\n// v1.13: 意見回饋翻頁控制列（最新在前；每頁 10 則）\nfunction renderFeedbackPager(page, totalPages, total) {\n"
  ],
  [
   "}\n// v1.95：新伺服器的游標分頁控制列（沒有「最後一頁」）\nfunction renderFeedbackPagerCursor(page, totalPages, total, hasMore) {\n  const btn = (label, target, disabled) =>\n    '<button class=\"fb-page-btn\" ' + (disabled ? 'disabled' : 'onclick=\"fbGoPage(' + target + ')\"') + '>' + label + '</button>';\n  const info = '第 ' + page + (totalPages ? ' / ' + totalPages : '') + ' 頁' + (total != null ? '（共 ' + total + ' 則，每頁 ' + FEEDBACK_PAGE_SIZE + '）' : '');\n  return `\n    <div class=\"fb-pager\" style=\"display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin:10px 0;\">\n      ${btn('« 第一頁', 1, page <= 1)}\n      ${btn('‹ 上一頁', page - 1, page <= 1)}\n      <span class=\"small\" style=\"color:#9aa3b0; padding:0 4px;\">${info}</span>\n      ${btn('下一頁 ›', page + 1, !hasMore)}\n    </div>`;\n}\nwindow.fbGoPage = function(n) {\n",
   "}\nwindow.fbGoPage = function(n) {\n"
  ],
  [
   "window.fbGoPage = function(n) {\n  const el = document.getElementById('tab-feedback');\n  if (feedbackSrv && feedbackSrv.paged) {\n    if (n < 1 || n > feedbackCursors.length) return;   // 只能走到已知起點的頁\n    feedbackPage = n;\n    if (n === 1) feedbackCursors = [null];\n    void loadFeedback(false).then(() => { if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); });\n    return;\n  }\n  feedbackPage = n;\n",
   "window.fbGoPage = function(n) {\n  feedbackPage = n;\n"
  ],
  [
   "  feedbackPage = n;\n  if (el) { renderFeedback(el); el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }\n",
   "  feedbackPage = n;\n  const el = document.getElementById('tab-feedback');\n  if (el) { renderFeedback(el); el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }\n"
  ],
  [
   "};\n// <<< v195-feedback-paging\n\n",
   "};\n\n"
  ]
 ],
 "oracle-admin/server_admin_patch.js": [
  [
   "\n  // >>> v200-feedback-paging\n  // ⭐v2.00（v6.710）Firestore 讀取降載：回饋統計只用 count()；明細改游標分頁。\n  //   舊做法（v1.31～v1.99）：總覽與「💬 意見回饋」分頁共用一份「整批讀最多 2,000 筆」的 30 分鐘快取，\n  //   快取一過期、或站長回覆／刪除一則，就再整批讀一次（用量洞察 2026/12/7～12/8：feedbacks 1,764 次／日）。\n  //   ⚠ Firestore 依「讀幾份文件」計費，Admin SDK 不豁免（它繞過的是安全規則，不是計費）。\n  //   ⭐ 未回覆數＝總數 − count(reply > '')：只有「reply 是非空字串」的文件落在這個範圍；\n  //     缺 reply 欄位（舊文件）、null、空字串都不在裡面 ⇒ 舊文件照樣算未回覆。\n  //     count() 每 1,000 個索引項目才算 1 次讀取 ⇒ 一次統計約 3 次讀取，跟回饋總數幾乎無關。\n  //     ⚠ 與舊算法（列表裡 !d.reply 的筆數）有兩處口徑差異（v6.710 審查 P2-3，站長端接受）：\n  //       ① reply 是「非字串的真值」（例如 true）時，舊算法算已回覆、新算法算未回覆；\n  //       ② 沒有 createdAt 的文件不在列表裡（舊算法不算），count() 會算進總數與未回覆數。\n  //       兩者都只可能是送出時自己夾帶或缺漏的欄位（正常送出一律帶 serverTimestamp、不帶 reply），\n  //       v6.710 起 firestore.rules 也擋下這兩種寫法 ⇒ 只剩舊資料可能出現。\n  //   ⭐ 明細：orderBy createdAt desc ＋ limit(頁大小＋1)（多拿 1 筆只為判斷還有沒有下一頁）。\n  //     游標＝上一頁最後一筆的文件 id（1 次讀取取回文件快照，排序鍵與文件 id 都精確）；\n  //     那一筆剛好被刪除 ⇒ 改用它的 createdAt 毫秒（同一毫秒內更舊的可能少一筆，回第一頁即恢復）；\n  //     createdAt 不是時間（玩家夾帶的字串等）⇒ next.at＝null，文件還在時不需要它。\n  //     ⚠ 不用 orderBy(documentId) 的精確兩鍵游標：那要多一個排序欄位，正式庫是否需要複合索引無法在這裡驗證。\n  //     ⚠ 不可以用 offset：被跳過的每一份文件都照算讀取。\n  //   ⚠ 明細列表的口徑與舊版一致（沒有 createdAt 的文件本來就不在舊列表裡，舊查詢也是 orderBy createdAt）；\n  //     統計口徑的差異見上面的 ②。\n  const FEEDBACK_PAGE_DEFAULT = 10;\n  const FEEDBACK_PAGE_MAX = 50;\n\n",
   "\n  // ── v1.31 (v6.272) feedbacks 快取（Firestore 讀取減量）──────────────\n  // 為什麼：「未回覆數」需要 client-side filter（Firestore 不支援\n  //   「reply == null OR reply 這個欄位不存在」的 OR），所以 /api/admin/stats 原本\n  //   **每開一次總覽就把 feedbacks 整包撈回來**；/api/admin/firebase/feedback 也是全撈。\n  //   ⚠⚠ Firestore 是「讀幾份文件算幾次」，Admin SDK **不豁免**\n  //   （它繞過的是安全規則，不是計費）—— 見 https://cloud.google.com/firestore/pricing\n  //   「Free tier … Document reads 50,000 per day」。\n  // 修法：完全比照 v1.19 的 getUsersStatsCached —— 結果快取 ＋ single-flight ＋\n  //   「過期先回舊值、背景刷新」。**查詢與欄位映射一字未動**，只是「什麼時候讀」改變。\n  //   ⚠ admin 自己按回覆／刪除後必須立刻看到 ⇒ 那兩支端點會呼叫 invalidateFeedbacksCache()。\n  //   ⚠ 另加一道 2000 筆安全上限（原註解說「通常 < 200 筆」，但無上限就是無上限），\n  //     回應帶 truncated 讓畫面標示，**絕不靜默截斷**（v6.218／v6.240 教訓）。\n  const FEEDBACKS_TTL_MS = 30 * 60 * 1000;  // v1.35 (v6.281)：5 分鐘 → 30 分鐘，與 USERS_STATS_TTL_MS 脫鉤（詳見檔頭）\n  const FEEDBACKS_CAP = 2000;\n  const _feedbacksCache = { at: 0, data: null, inFlight: null };\n\n"
  ],
  [
   "\n  function _fbMapDoc(d) {\n    // 欄位映射與 v0.4／v1.31 的整批讀取版一字不差\n    const data = d.data();\n    return {\n      id: d.id, ...data,\n      createdAt: tsToMillis(data.createdAt),\n      updatedAt: tsToMillis(data.updatedAt),\n      repliedAt: tsToMillis(data.repliedAt),\n    };\n  }\n",
   "\n  async function computeFeedbacksAll() {\n    // ↓ 排序與欄位映射與 v0.4 的原始碼一字不差，只多了 .limit(FEEDBACKS_CAP)\n    const snap = await adminDb.collection('feedbacks')\n      .orderBy('createdAt', 'desc').limit(FEEDBACKS_CAP).get();\n    const items = snap.docs.map(d => {\n      const data = d.data();\n      return {\n        id: d.id, ...data,\n        createdAt: tsToMillis(data.createdAt),\n        updatedAt: tsToMillis(data.updatedAt),\n        repliedAt: tsToMillis(data.repliedAt),\n      };\n    });\n    return { items, truncated: items.length >= FEEDBACKS_CAP, at: Date.now() };\n  }\n"
  ],
  [
   "\n  /** 回饋統計：總數、未回覆數（＋可選的 24 小時新增）。全部走 count()。 */\n  async function feedbackCounts(since) {\n    const col = adminDb.collection('feedbacks');\n    const [totalSnap, repliedSnap, new24hSnap] = await Promise.all([\n      col.count().get(),\n      col.where('reply', '>', '').count().get(),\n      since ? col.where('createdAt', '>', since).count().get() : Promise.resolve(null),\n    ]);\n    const total = totalSnap.data().count;\n    const replied = repliedSnap.data().count;\n    const out = { total, unreplied: Math.max(0, total - replied) };\n    if (new24hSnap) out.new24h = new24hSnap.data().count;\n    return out;\n  }\n",
   "\n  async function getFeedbacksCached() {\n    const now = Date.now();\n    if (_feedbacksCache.data && now - _feedbacksCache.at < FEEDBACKS_TTL_MS) {\n      return _feedbacksCache.data;                     // 新鮮：直接回（0 次 Firestore 讀取）\n    }\n    if (!_feedbacksCache.inFlight) {                   // single-flight：同時多發只撈一輪\n      _feedbacksCache.inFlight = computeFeedbacksAll()\n        .then((data) => { _feedbacksCache.data = data; _feedbacksCache.at = data.at; return data; })\n        .finally(() => { _feedbacksCache.inFlight = null; });\n    }\n    if (_feedbacksCache.data) {\n      // 過期但有舊值：先回舊值，讓刷新在背景跑完（失敗只記 log，下一發再試）\n      _feedbacksCache.inFlight.catch((e) => console.warn('[admin] feedbacks 背景刷新失敗:', e && e.message));\n      return _feedbacksCache.data;\n    }\n    return _feedbacksCache.inFlight;                   // 冷啟動：等第一次撈\n  }\n"
  ],
  [
   "\n  /** 解析分頁參數；不合法回 { error }。 */\n  function _fbPageArgs(q) {\n    const n = parseInt(String((q && q.pageSize) || ''), 10);\n    const pageSize = Number.isFinite(n) && n > 0 ? Math.min(n, FEEDBACK_PAGE_MAX) : FEEDBACK_PAGE_DEFAULT;\n    const afterId = q && typeof q.afterId === 'string' ? q.afterId : '';\n    // Firestore 文件 id 不可含 /、不可是 . 或 ..、不可是 __xxx__（保留字）；送進 doc() 會直接拋錯\n    if (afterId && (afterId.length > 200 || afterId.includes('/') || afterId === '.' || afterId === '..' || /^__.*__$/.test(afterId))) {\n      return { error: 'afterId 不合法' };\n    }\n    // afterAt 只在「游標那一筆已被刪除」時才用到；文件還在時不看它（v6.710 審查 P2-1）\n    const atRaw = q && q.afterAt != null && q.afterAt !== '' ? Number(q.afterAt) : NaN;\n    return { pageSize, afterId, afterAt: Number.isFinite(atRaw) ? atRaw : null, withCounts: !afterId || (q && q.withCounts === '1') };\n  }\n\n  /** 讀一頁回饋（最新在前）。回傳 { items, hasMore, next }。 */\n  async function feedbackPage(args) {\n    const col = adminDb.collection('feedbacks');\n    let q = col.orderBy('createdAt', 'desc');\n    if (args.afterId) {\n      const cur = await col.doc(args.afterId).get();               // 1 次讀取：精確游標\n      if (cur.exists) q = q.startAfter(cur);\n      else if (args.afterAt != null) q = q.startAfter(admin.firestore.Timestamp.fromMillis(args.afterAt));\n      else { const e = new Error('游標那一則已被刪除，請回第一頁'); e.status = 409; throw e; }\n    }\n    const snap = await q.limit(args.pageSize + 1).get();\n    const docs = snap.docs.slice(0, args.pageSize);\n    const items = docs.map(_fbMapDoc);\n    const hasMore = snap.docs.length > args.pageSize;\n    const last = items[items.length - 1];\n    const at = last && typeof last.createdAt === 'number' && Number.isFinite(last.createdAt) ? last.createdAt : null;\n    return { items, hasMore, next: hasMore && last ? { id: last.id, at } : null };\n  }\n  // <<< v200-feedback-paging\n\n",
   "\n  /** admin 自己改動 feedbacks 之後叫它，讓下一發一定重新讀（不然站長會看到自己的回覆消失）。 */\n  function invalidateFeedbacksCache() { _feedbacksCache.at = 0; _feedbacksCache.data = null; }\n\n"
  ],
  [
   "          const since = admin.firestore.Timestamp.fromMillis(h24);\n          // ⭐v2.00（v6.710）：總數、24 小時新增、未回覆數全部走 count()（見 v200-feedback-paging）。\n          //   每次約 3 次讀取、永遠是即時值，不再整批讀文件。\n          const c = await feedbackCounts(since);\n          feedback = {\n",
   "          const since = admin.firestore.Timestamp.fromMillis(h24);\n          const [totalSnap, new24hSnap] = await Promise.all([\n            adminDb.collection('feedbacks').count().get(),\n            adminDb.collection('feedbacks').where('createdAt', '>', since).count().get(),\n          ]);\n          // 未回覆數：需要 client-side filter，因為 firestore 不支援 OR (reply == null OR reply does not exist)\n          // 改抓全部 doc 內存計算（feedback 通常 < 200 筆，可接受）\n          // ⚠⚠ v1.31 (v6.272)：這一行原本是 `adminDb.collection('feedbacks').get()`\n          //   —— **每開一次總覽分頁就把整個 collection 讀一次**，是 Firebase 讀取額度的\n          //   實際消耗者之一。改走 getFeedbacksCached()（TTL 5 分鐘），filter 條件逐字不變。\n          //   total / new24h 仍走 count() aggregation（各 1 次讀取、永遠精確、算法一字未動），\n          //   只有「未回覆數」是快取值 ⇒ 回應多帶 unrepliedAt 讓畫面標示資料時間。\n          const _fbAll = await getFeedbacksCached();\n          const unreplied = _fbAll.items.filter(d => !d.reply).length;\n          feedback = {\n"
  ],
  [
   "            enabled: true,\n            total: c.total,\n            new24h: c.new24h,\n            unreplied: c.unreplied,\n            // ⚠ 不再回 unrepliedAt／unrepliedTruncated：未回覆數現在是即時值（舊後台會因此不再顯示「資料時間」）\n          };\n",
   "            enabled: true,\n            total: totalSnap.data().count,\n            new24h: new24hSnap.data().count,\n            unreplied,\n            unrepliedAt: _fbAll.at,\n            unrepliedTruncated: _fbAll.truncated,\n          };\n"
  ],
  [
   "      });\n      res.json({ ok: true });\n",
   "      });\n      invalidateFeedbacksCache();   // v1.31：站長寫完回覆必須立刻看得到，不能等 TTL\n      res.json({ ok: true });\n"
  ],
  [
   "      await adminDb.collection('feedbacks').doc(req.params.id).delete();\n      res.json({ ok: true });\n",
   "      await adminDb.collection('feedbacks').doc(req.params.id).delete();\n      invalidateFeedbacksCache();   // v1.31：刪掉的那則必須立刻從列表消失\n      res.json({ ok: true });\n"
  ],
  [
   "    try {\n      // ⭐v2.00（v6.710）：改成游標分頁（見 v200-feedback-paging）。一頁＝頁大小＋1 次讀取\n      //   （翻到下一頁再多 1 次讀游標文件）；第一頁另外帶總數與未回覆數（count()，約 2 次讀取）。\n      //   ⚠ truncated＝「後面還有」，讓還沒更新的舊後台頁面至少會顯示「這不是全部」。\n      const args = _fbPageArgs(req.query || {});\n      if (args.error) return res.status(400).json({ error: args.error });\n      // 統計失敗（暫時錯誤、配額）只讓總數顯示「?」，不擋列表（v6.710 審查 P2-2）\n      const [page, counts] = await Promise.all([\n        feedbackPage(args),\n        args.withCounts ? feedbackCounts(null).catch(() => null) : Promise.resolve(null),\n      ]);\n      res.json({\n        feedback: page.items, hasMore: page.hasMore, next: page.next,\n        counts, pageSize: args.pageSize, paged: 1, at: Date.now(), truncated: page.hasMore,\n      });\n    } catch (err) { res.status(err && err.status === 409 ? 409 : 500).json({ error: err.message }); }\n  });\n",
   "    try {\n      // v0.4: 不限上限（fetch all），讓 client 顯示完整列表\n      // ⚠⚠ v1.31 (v6.272)：這裡原本每點一次「💬 意見回饋」分頁就把整個 collection\n      //   讀一次（N 次 Firestore 讀取）。改走 getFeedbacksCached()：排序（createdAt desc）\n      //   與欄位映射一字未動，TTL 5 分鐘內是 0 次讀取。\n      //   回應多帶 at / truncated，讓畫面標示資料時間與「有沒有被 2000 筆上限截斷」。\n      const _fbAll = await getFeedbacksCached();\n      res.json({ feedback: _fbAll.items, at: _fbAll.at, truncated: _fbAll.truncated, cached: true });\n    } catch (err) { res.status(500).json({ error: err.message }); }\n  });\n"
  ],
  [
   "    //     ⇒ 自己再取一次 firestore handle（initializeApp 已在那邊做過，這裡不重複初始化）。\n    // >>> v200-card-policy-watch\n    // ⭐v2.00（v6.710）Firestore 讀取降載：每分鐘 get() 一次（約 1,440 次讀取／日，用量洞察 config 1,441 次）\n    //   改成**伺服器共用的單一文件監聽**（整個程序只有一條，跟玩家人數無關）。\n    //   計費：建立監聽時 1 次讀取，之後只有文件真的變更才各 1 次；SDK 會自己重連，\n    //   斷線超過 30 分鐘重連時官方算一次新查詢（1 次讀取）。站長按儲存後幾秒內生效（舊版最慢 60 秒）。\n    //   ⚠ 計時器仍每 60 秒醒來一次，但**只檢查監聽在不在**（0 次讀取）：\n    //     firebase-admin 還沒就緒、或監聽因錯誤終止 ⇒ 下一輪重建；監聽存在時什麼都不讀。\n    //   ⚠ 監聽出錯不改政策：TENG 裡的政策維持最後一次成功套用的值（fail-closed，絕不放寬）。\n    //   ⚠ 啟動時仍最多等 5 秒拿第一份快照（與舊版相同），逾時就先註冊錦標賽路由、讓監聽在背景接手。\n    const CARD_POLICY_POLL_MS = 60 * 1000;\n",
   "    //     ⇒ 自己再取一次 firestore handle（initializeApp 已在那邊做過，這裡不重複初始化）。\n    const CARD_POLICY_POLL_MS = 60 * 1000;\n"
  ],
  [
   "    const CARD_POLICY_POLL_MS = 60 * 1000;\n    let _cpUnsub = null;          // 目前的監聽（null＝沒有，計時器下一輪會建）\n    let _cpSince = 0;             // 這條監聽建立的時間\n    // ⚠ 保險（v6.710 審查 P3-3）：連線半開這類 SDK 沒偵測到的停住，計時器只看「監聽在不在」看不出來\n    //   ⇒ 每 6 小時主動重建一次（每次 1 次讀取，一天約 4 次）。重建時政策維持現值。\n    const CARD_POLICY_REWATCH_MS = 6 * 60 * 60 * 1000;\n    let _cpFirstWait = null;      // 啟動時等第一份快照用\n    function _applyCardPolicySnap(snap) {\n      try {\n",
   "    const CARD_POLICY_POLL_MS = 60 * 1000;\n    async function _syncCardPolicy() {\n      try {\n"
  ],
  [
   "      try {\n        if (!snap.exists) { if (typeof TENG.resetCardPolicy === 'function') TENG.resetCardPolicy(); return; }\n",
   "      try {\n        if (!TENG || typeof TENG.setCardPolicy !== 'function') return;   // 舊 bundle\n        const _fa = (await import('firebase-admin')).default;\n        if (!_fa.apps.length) {                                          // 沒有金鑰／還沒 initializeApp\n          // ⚠ 開機時錦標賽 IIFE 很可能跑在 firebase-admin 的 initializeApp 之前\n          //   ⇒ 第一次同步會靜默略過。出個聲，免得以為政策有生效。\n          console.warn('[card-policy] firebase-admin 尚未就緒，這一輪同步略過（下一輪會再試）');\n          return;\n        }\n        const snap = await _fa.firestore().collection('config').doc('cardPolicy').get();\n        if (!snap.exists) { if (typeof TENG.resetCardPolicy === 'function') TENG.resetCardPolicy(); return; }\n"
  ],
  [
   "      } catch (e) {\n        console.warn('[card-policy] 套用失敗（維持現值）:', (e && e.message) || e);\n      }\n    }\n    /** 確保監聽存在；不存在就建一條（已存在時 0 次讀取、立刻回）。 */\n    async function _syncCardPolicy() {\n      try {\n        if (_cpUnsub && Date.now() - _cpSince >= CARD_POLICY_REWATCH_MS) {\n          const old = _cpUnsub; _cpUnsub = null;\n          try { old(); } catch (e0) { /* noop */ }\n        }\n        if (_cpUnsub) return;\n        if (!TENG || typeof TENG.setCardPolicy !== 'function') return;   // 舊 bundle\n        const _fa = (await import('firebase-admin')).default;\n        if (!_fa.apps.length) {                                          // 沒有金鑰／還沒 initializeApp\n          // ⚠ 開機時錦標賽 IIFE 很可能跑在 firebase-admin 的 initializeApp 之前\n          //   ⇒ 第一次會靜默略過。出個聲，免得以為政策有生效。\n          console.warn('[card-policy] firebase-admin 尚未就緒，這一輪略過（下一輪會再試）');\n          return;\n        }\n        if (_cpUnsub) return;                                            // await 期間另一輪已經建好\n        let unsub = null;\n        unsub = _fa.firestore().collection('config').doc('cardPolicy').onSnapshot(\n          (snap) => {\n            _applyCardPolicySnap(snap);\n            if (_cpFirstWait) { const r = _cpFirstWait; _cpFirstWait = null; r(); }\n          },\n          (err) => {\n            // 監聽已經被 SDK 終止 ⇒ 清掉，計時器下一輪重建；政策維持現值\n            console.warn('[card-policy] 監聽中斷（維持現值，下一輪重建）:', (err && err.message) || err);\n            if (_cpUnsub === unsub) _cpUnsub = null;\n            try { if (unsub) unsub(); } catch (e2) { /* noop */ }\n            if (_cpFirstWait) { const r = _cpFirstWait; _cpFirstWait = null; r(); }\n          },\n        );\n        _cpUnsub = unsub;\n        _cpSince = Date.now();\n      } catch (e) {\n        console.warn('[card-policy] 建立監聽失敗（維持現值）:', (e && e.message) || e);\n      }\n",
   "      } catch (e) {\n        console.warn('[card-policy] 同步失敗（維持現值）:', (e && e.message) || e);\n      }\n"
  ],
  [
   "    // ⚠⚠ 不可以無條件 await：這一段在錦標賽 IIFE 的最前面，後面才註冊 /api/tournament 的路由。\n    //   Firestore 若不通，整組錦標賽路由會一直是 404（Fable 5.1 對抗性審查抓到）。給它 5 秒，逾時就先走。\n    await Promise.race([\n",
   "    // ⚠⚠ 不可以無條件 await：這一段在錦標賽 IIFE 的最前面，後面才註冊 /api/tournament 的路由。\n    //   Firestore 若不通，firebase-admin 會退避重試（總時間可到分鐘級）⇒ 整組錦標賽路由\n    //   在那段時間都是 404（Fable 5.1 對抗性審查抓到）。給它 5 秒，逾時就先走、讓計時器接手。\n    await Promise.race([\n"
  ],
  [
   "    await Promise.race([\n      new Promise((r) => { _cpFirstWait = r; void _syncCardPolicy().then(() => { if (!_cpUnsub && _cpFirstWait) { _cpFirstWait = null; r(); } }); }),\n      new Promise((r) => { const _t0 = setTimeout(r, 5000); if (_t0 && _t0.unref) _t0.unref(); }),\n",
   "    await Promise.race([\n      _syncCardPolicy(),\n      new Promise((r) => { const _t0 = setTimeout(r, 5000); if (_t0 && _t0.unref) _t0.unref(); }),\n"
  ],
  [
   "    ]);\n    _cpFirstWait = null;\n    try { const _t = setInterval(_syncCardPolicy, CARD_POLICY_POLL_MS); if (_t && _t.unref) _t.unref(); } catch (e) { /* noop */ }\n",
   "    ]);\n    try { const _t = setInterval(_syncCardPolicy, CARD_POLICY_POLL_MS); if (_t && _t.unref) _t.unref(); } catch (e) { /* noop */ }\n"
  ],
  [
   "    try { const _t = setInterval(_syncCardPolicy, CARD_POLICY_POLL_MS); if (_t && _t.unref) _t.unref(); } catch (e) { /* noop */ }\n    console.log('[card-policy] v2.00 已啟動：監聽 config/cardPolicy（計時器每 ' + (CARD_POLICY_POLL_MS / 1000) + ' 秒只檢查監聽在不在）');\n    // <<< v200-card-policy-watch\n    // <<< v6340-card-policy\n",
   "    try { const _t = setInterval(_syncCardPolicy, CARD_POLICY_POLL_MS); if (_t && _t.unref) _t.unref(); } catch (e) { /* noop */ }\n    console.log('[card-policy] v6.340 已啟動：每 ' + (CARD_POLICY_POLL_MS / 1000) + ' 秒同步一次 config/cardPolicy');\n    // <<< v6340-card-policy\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " */\nexport const VERSION = '6.710';\n",
   " */\nexport const VERSION = '6.709';\n"
  ]
 ],
 "static/site-version.txt": [
  [
   "6.710\n",
   "6.709\n"
  ]
 ]
};

export function revertV6710IfPresent(path, source) {
  let text = revertV6711IfPresent(path, normEol(String(source)));
  const pairs = V6710_PAIRS[path];
  if (!pairs || !pairs.some(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6710 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
