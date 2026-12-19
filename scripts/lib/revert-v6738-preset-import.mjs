// v6.738 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.737）。
//   歷史守衛的還原鏈由新到舊：revert-sv214 先呼叫本檔，把 v6.738 的改動退回 v6.737。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6739IfPresent } from './revert-v6739-order-printing.mjs';   // ⭐v6.739：還原鏈由新到舊，先退回 v6.738

export const V6738_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG Oracle Admin v1.98</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n",
  "pairs": [
   [
    "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG Oracle Admin v1.98</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n",
    "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG Oracle Admin v1.97</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n"
   ],
   [
    "\n  <header>\n    <h1>🛠️ PTCG Oracle Admin <span class=\"small\">v1.98</span></h1>\n    <div class=\"header-actions\">\n",
    "\n  <header>\n    <h1>🛠️ PTCG Oracle Admin <span class=\"small\">v1.97</span></h1>\n    <div class=\"header-actions\">\n"
   ],
   [
    "\n  el.innerHTML = '<h2>預設牌組</h2><p>下架不會刪除玩家已複製、報名或對戰中的牌表。</p>'\n    + '<label>牌組名稱 <input id=\"preset-name\" maxlength=\"100\"></label><p>文字格式：張數 卡名 #卡片ID，或 張數 卡名 卡包 卡號（牌組編輯器「匯出文字」的格式）。單一卡名有多個版本時請填卡包與卡號。</p>'\n    // ⭐admin v6.738：官網牌組代碼 → 轉成「張數 卡名 #卡片ID」填進下面的文字框，再照常預覽（用玩家端同一支 /api/decode-tw-deck）\n    + '<p><label>或貼台灣官網牌組代碼 <input id=\"preset-twcode\" placeholder=\"XXXXXX-XXXXXX-XXXXXX\" maxlength=\"20\"></label> <button id=\"preset-twcode-btn\" onclick=\"presetFromTwCode()\">用官網代碼填入</button></p>'\n    + '<textarea id=\"preset-text\" rows=\"12\" style=\"width:100%;box-sizing:border-box;\" aria-label=\"牌表文字\"></textarea>'\n",
    "\n  el.innerHTML = '<h2>預設牌組</h2><p>下架不會刪除玩家已複製、報名或對戰中的牌表。</p>'\n    + '<label>牌組名稱 <input id=\"preset-name\" maxlength=\"100\"></label><p>文字格式：張數 卡名 #卡片ID，或 張數 卡名 卡包 卡號。單一卡名有多個版本時請填精確卡號。</p>'\n    + '<textarea id=\"preset-text\" rows=\"12\" style=\"width:100%;box-sizing:border-box;\" aria-label=\"牌表文字\"></textarea>'\n"
   ],
   [
    "\n  });\n}\n// ⭐admin v6.738：官網牌組代碼匯入（站長 2026-12-20 建議）。只負責把代碼轉成文字填進文字框；合法性一律交給「預覽並匯入」的伺服器檢查。\nwindow.presetFromTwCode = async function() {\n  if (presetAdminBusy) return;\n  const code = (document.getElementById('preset-twcode').value || '').trim();\n  if (!/^[A-Za-z0-9]{6}-[A-Za-z0-9]{6}-[A-Za-z0-9]{6}$/.test(code)) { alert('代碼格式錯誤：XXXXXX-XXXXXX-XXXXXX（3 段，每段 6 個英數字）'); return; }\n  presetAdminBusy = true;\n  const btn = document.getElementById('preset-twcode-btn');\n  if (btn) { btn.disabled = true; btn.textContent = '讀取官網中…（最多約 20 秒）'; }\n  try {\n    const r = await fetch('/api/decode-tw-deck/' + code);\n    const data = await r.json().catch(() => ({}));\n    if (!r.ok || !Array.isArray(data.entries) || !data.entries.length) { alert('官網代碼讀取失敗：' + (data.error || r.status)); return; }\n    document.getElementById('preset-text').value = presetTextFromTwEntries(data.entries);\n    // 傳說競技場（兩張合一）：預組目錄不支援右半的編號 ⇒ 先講清楚，免得預覽時才看到不直覺的錯誤\n    //   ⚠ 這三個 id 與 src/lib/game/effects/_shared.ts 的 TWO_CARD_STADIUM_LEFT_IDS 相同（admin 不能 import TS；test-v6738 比對兩邊一致）\n    const legend = data.entries.some(e => ['19621', '19622', '19623'].includes(String(e.cardId)));\n    alert('已填入 ' + data.entries.length + ' 種、共 ' + data.entries.reduce((s, e) => s + (Number(e.count) || 0), 0) + ' 張；請填牌組名稱後按「預覽並匯入」'\n      + (legend ? '\\n\\n⚠ 這副牌有傳說競技場（兩張合一），預設牌組目前不支援，預覽會被擋下。' : '')\n      + '\\n若某一行對不到本站卡片，預覽會說是第幾行；可以改成那張卡在本站的「卡包 卡號」。');\n  } catch (e) { alert('官網代碼讀取失敗：' + (e && e.message || e)); }\n  finally { presetAdminBusy = false; if (btn) { btn.disabled = false; btn.textContent = '用官網代碼填入'; } }\n};\n/** 官網解碼結果 → 牌表文字（純函式，守衛直接驗）：有卡片 ID 用「#ID」，沒有就退回「卡包 卡號」，都沒有只寫卡名（伺服器會說是哪一行對不到）。 */\nfunction presetTextFromTwEntries(entries) {\n  return entries.map(e => {\n    const n = Number(e.count) || 0, name = String(e.name || '').trim();\n    if (/^\\d+$/.test(String(e.cardId || ''))) return n + ' ' + name + ' #' + e.cardId;\n    if (e.setCode && e.collectorNumber) return n + ' ' + name + ' ' + e.setCode + ' ' + e.collectorNumber;\n    return n + ' ' + name;\n  }).join('\\n');\n}\n",
    "\n  });\n}\n"
   ],
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.738';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.737';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "src/lib/decks/managed-presets.ts": {
  "marker": "\nimport { validateDeck } from './validation';\nimport { isHiddenFromPlayers, resolvePlayerFacingCardId } from '../cards/visibility';\n\n",
  "pairs": [
   [
    "\nimport { validateDeck } from './validation';\nimport { isHiddenFromPlayers, resolvePlayerFacingCardId } from '../cards/visibility';\n\n",
    "\nimport { validateDeck } from './validation';\n\n"
   ],
   [
    "\n    let cards: Card[];\n    if (exact) {\n      // ⭐v6.738：下架卡的 id 換成替代卡（與玩家端同一支）；對不到時分清楚是「本站沒有這個 ID」還是「卡名不一樣」\n      const id = resolvePlayerFacingCardId(exact[3]);\n      const byId = pool.get(id);\n      if (!byId) throw new Error(`第 ${i + 1} 行：本站卡庫沒有 #${exact[3]}（可能是本站沒收錄的印刷），請改填本站版本的「卡包 卡號」或卡片 ID`);\n      if (byId.name !== exact[2].trim()) throw new Error(`第 ${i + 1} 行：#${exact[3]}${id !== exact[3] ? `（本站對應 #${id}）` : ' '}在本站的卡名是「${byId.name}」，不是「${exact[2].trim()}」`);\n      cards = [byId];\n    } else if (full) {\n      cards = [...pool.values()].filter(c => c.name === full[2].trim() && c.setCode === full[3] && c.collectorNumber === full[4] && !isHiddenFromPlayers(c.id));\n      // ⭐v6.738：同一個「卡名＋卡包＋卡號」官網常有好幾個 id（全卡庫 517 組；例：謝米 M2a 012/193 有 3 個、裁判 MC 711/742 有 2 個）。\n      //   這些 id 的規則欄位（HP、招式、特性、標記、弱點、撤退…）全部相同，只有 77 組繪師或卡圖不同 ⇒ 對戰上選哪個都一樣：\n      //   排除下架卡後固定取數字最小的（非純數字 id 退回字串比較），同一份牌表每次結果相同，不再當成「多個版本」擋下。\n      //   站長 2026-12-20 用牌組編輯器匯出的文字貼進 admin 預組匯入時被擋（牌組編輯器的文字匯入本來就接受）。\n      const key = (c: Card) => (/^\\d+$/.test(c.id) ? [0, Number(c.id), ''] as const : [1, 0, c.id] as const);\n      const before = (a: Card, b: Card) => { const x = key(a), y = key(b); return x[0] !== y[0] ? x[0] < y[0] : x[0] === 0 ? x[1] <= y[1] : x[2] <= y[2]; };\n      if (cards.length > 1) cards = [cards.reduce((a, b) => (before(a, b) ? a : b))];\n    }\n    else cards = [...pool.values()].filter(c => c.name === simple![2].trim());\n",
    "\n    let cards: Card[];\n    if (exact) cards = [...pool.values()].filter(c => c.id === exact[3] && c.name === exact[2].trim());\n    else if (full) cards = [...pool.values()].filter(c => c.name === full[2].trim() && c.setCode === full[3] && c.collectorNumber === full[4]);\n    else cards = [...pool.values()].filter(c => c.name === simple![2].trim());\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.738';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.738';\n",
    "\n */\nexport const VERSION = '6.737';\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.738\n",
  "pairs": [
   [
    "6.738\n",
    "6.737\n"
   ]
  ]
 }
};

export function revertV6738IfPresent(path, source) {
  const edit = V6738_EDITS[path];
  let text = revertV6739IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6738 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
