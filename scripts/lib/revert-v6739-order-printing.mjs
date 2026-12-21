// v6.739 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.738）。
//   歷史守衛的還原鏈由新到舊：revert-v6738 先呼叫本檔，把 v6.739 的改動退回 v6.738。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6740IfPresent } from './revert-v6740-muse-ai.mjs';   // ⭐v6.740：還原鏈由新到舊，先退回 v6.739

export const V6739_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG Oracle Admin v1.99</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n",
  "pairs": [
   [
    "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG Oracle Admin v1.99</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n",
    "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG Oracle Admin v1.98</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n"
   ],
   [
    "\n  <header>\n    <h1>🛠️ PTCG Oracle Admin <span class=\"small\">v1.99</span></h1>\n    <div class=\"header-actions\">\n",
    "\n  <header>\n    <h1>🛠️ PTCG Oracle Admin <span class=\"small\">v1.98</span></h1>\n    <div class=\"header-actions\">\n"
   ],
   [
    "\nlet presetAdminData = null, presetAdminBusy = false;\n// ⭐admin v1.99（v6.739 審查 P2）排序／下架／復原後重新載入時，停在「剛剛操作的那一副」所在的分頁（通用分頁每次重建清單都會回第 1 頁）\nlet presetFocusId = null;\nasync function loadPresetDecks() {\n",
    "\nlet presetAdminData = null, presetAdminBusy = false;\nasync function loadPresetDecks() {\n"
   ],
   [
    "\n    + '<textarea id=\"preset-text\" rows=\"12\" style=\"width:100%;box-sizing:border-box;\" aria-label=\"牌表文字\"></textarea>'\n    + '<button onclick=\"presetPreview()\">預覽並匯入</button><div id=\"preset-preview\" style=\"white-space:pre-wrap;\"></div>'\n    // ⭐admin v1.99（v6.739）調整順序：玩家端照這裡的順序顯示；新上架的預組自動排在最上面\n    + '<p>順序＝玩家看到的順序（新上架的自動排最上面）。<button id=\"preset-sink-btn\" onclick=\"presetSinkDeleted()\">把已下架的全部移到最後</button></p>'\n    + '<div id=\"preset-list\"></div>';\n  const list = document.getElementById('preset-list');\n  const last = data.decks.length - 1;\n  data.decks.forEach((d, i) => {\n    const row = document.createElement('p');\n    const label = document.createElement('span');\n    label.textContent = (i + 1) + '. ' + d.name + '（' + d.entries.reduce((s,e) => s+e.count,0) + ' 張）' + (d.deleted ? ' 已下架 ' : ' ');\n    const button = document.createElement('button'); button.textContent = d.deleted ? '復原' : '下架';\n    button.onclick = () => presetChange(d.deleted ? 'restore' : 'delete', d);\n    row.append(label, button);\n    // 排序鈕：⤒ 最上、↑ 上移、↓ 下移、⤓ 最下（位置＝整份目錄含已下架的索引）\n    for (const [txt, to, tip] of [['⤒', 0, '移到最上面'], ['↑', i - 1, '上移一格'], ['↓', i + 1, '下移一格'], ['⤓', last, '移到最下面']]) {\n      const b = document.createElement('button'); b.textContent = txt; b.title = tip; b.className = 'preset-move';\n      b.disabled = to < 0 || to > last || to === i;\n      b.onclick = () => presetMove(d, to);\n      row.append(' ', b);\n    }\n    list.append(row);\n  });\n  const focusIdx = presetFocusId == null ? -1 : data.decks.findIndex(d => d.id === presetFocusId);\n  presetFocusId = null;\n  if (focusIdx >= 0) list.dataset.focusIndex = String(focusIdx);   // listPager 讀了就刪\n}\n",
    "\n    + '<textarea id=\"preset-text\" rows=\"12\" style=\"width:100%;box-sizing:border-box;\" aria-label=\"牌表文字\"></textarea>'\n    + '<button onclick=\"presetPreview()\">預覽並匯入</button><div id=\"preset-preview\" style=\"white-space:pre-wrap;\"></div><div id=\"preset-list\"></div>';\n  const list = document.getElementById('preset-list');\n  data.decks.forEach(d => {\n    const row = document.createElement('p');\n    const label = document.createElement('span');\n    label.textContent = d.name + '（' + d.entries.reduce((s,e) => s+e.count,0) + ' 張）' + (d.deleted ? ' 已下架 ' : ' ');\n    const button = document.createElement('button'); button.textContent = d.deleted ? '復原' : '下架';\n    button.onclick = () => presetChange(d.deleted ? 'restore' : 'delete', d);\n    row.append(label, button); list.append(row);\n  });\n}\n"
   ],
   [
    "\n};\nasync function presetMove(deck, to) {\n  if (presetAdminBusy) return;\n  presetAdminBusy = true;\n  try {\n    const r = await api('/api/admin-preset-decks', { method:'POST', body:JSON.stringify({ action:'move', id:deck.id, to, revision:presetAdminData.revision, requestId:crypto.randomUUID() }) });\n    if (r.error) alert(r.error); else { presetFocusId = deck.id; await loadPresetDecks(); }\n  } finally { presetAdminBusy = false; }\n}\nwindow.presetSinkDeleted = async function() {\n  if (presetAdminBusy || !confirm('把所有已下架的預組移到最後面？（上架中的順序不變）')) return;\n  presetAdminBusy = true;\n  try {\n    const r = await api('/api/admin-preset-decks', { method:'POST', body:JSON.stringify({ action:'sinkDeleted', revision:presetAdminData.revision, requestId:crypto.randomUUID() }) });\n    if (r.error) alert(r.error); else await loadPresetDecks();\n  } finally { presetAdminBusy = false; }\n};\nasync function presetChange(action, deck) {\n",
    "\n};\nasync function presetChange(action, deck) {\n"
   ],
   [
    "\n    const r = await api('/api/admin-preset-decks', { method:'POST', body:JSON.stringify({ action, id:deck.id, revision:presetAdminData.revision, requestId:crypto.randomUUID() }) });\n    if (r.error) alert(r.error); else { presetFocusId = deck.id; await loadPresetDecks(); }   // ⭐v6.739：停在原分頁\n  } finally { presetAdminBusy = false; }\n",
    "\n    const r = await api('/api/admin-preset-decks', { method:'POST', body:JSON.stringify({ action, id:deck.id, revision:presetAdminData.revision, requestId:crypto.randomUUID() }) });\n    if (r.error) alert(r.error); else await loadPresetDecks();\n  } finally { presetAdminBusy = false; }\n"
   ],
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.739';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.738';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ],
   [
    "\n    if(state.rows.length!==rows.length||state.rows[0]!==rows[0]||state.rows.at(-1)!==rows.at(-1))state.page=1;\n    if(list.dataset.focusIndex){state.page=Math.floor(Number(list.dataset.focusIndex)/pageSize)+1;delete list.dataset.focusIndex;}\n    state.rows=rows;const pages=Math.max(1,Math.ceil(rows.length/pageSize));state.page=Math.min(state.page,pages);\n",
    "\n    if(state.rows.length!==rows.length||state.rows[0]!==rows[0]||state.rows.at(-1)!==rows.at(-1))state.page=1;\n    state.rows=rows;const pages=Math.max(1,Math.ceil(rows.length/pageSize));state.page=Math.min(state.page,pages);\n"
   ]
  ]
 },
 "src/lib/account/SiteAccount.svelte": {
  "marker": "\n      if (t && ((rootEl && rootEl.contains(t)) || (menuEl && menuEl.contains(t)))) return;\n      // ⭐v6.739（站長 iPhone 回報：重複按帳號鈕關不掉）：手機選單的遮罩蓋住整個畫面（含底部帳號鈕），\n      //   以前在 pointerdown 就收起 ⇒ 遮罩當場消失，iOS Safari 接著送出的 click 落到遮罩底下的帳號鈕 ⇒ 又打開了。\n      //   遮罩改由它自己的 click（onclick={closeMenu}）收起：click 發生時遮罩還在，點擊不會穿透到帳號鈕。\n      if (t instanceof Element && t.closest('.sa-dim')) return;\n      // Google 連結的確認視窗、站內確認視窗（位於選單外）裡的點擊不收起選單\n",
  "pairs": [
   [
    "\n      if (t && ((rootEl && rootEl.contains(t)) || (menuEl && menuEl.contains(t)))) return;\n      // ⭐v6.739（站長 iPhone 回報：重複按帳號鈕關不掉）：手機選單的遮罩蓋住整個畫面（含底部帳號鈕），\n      //   以前在 pointerdown 就收起 ⇒ 遮罩當場消失，iOS Safari 接著送出的 click 落到遮罩底下的帳號鈕 ⇒ 又打開了。\n      //   遮罩改由它自己的 click（onclick={closeMenu}）收起：click 發生時遮罩還在，點擊不會穿透到帳號鈕。\n      if (t instanceof Element && t.closest('.sa-dim')) return;\n      // Google 連結的確認視窗、站內確認視窗（位於選單外）裡的點擊不收起選單\n",
    "\n      if (t && ((rootEl && rootEl.contains(t)) || (menuEl && menuEl.contains(t)))) return;\n      // Google 連結的確認視窗、站內確認視窗（位於選單外）裡的點擊不收起選單\n"
   ]
  ]
 },
 "src/lib/decks/managed-presets.ts": {
  "marker": "\nimport { validateDeck } from './validation';\nimport { resolvePlayerFacingCardId } from '../cards/visibility';\nimport { canonicalCard } from '../cards/printing';\n\n",
  "pairs": [
   [
    "\nimport { validateDeck } from './validation';\nimport { resolvePlayerFacingCardId } from '../cards/visibility';\nimport { canonicalCard } from '../cards/printing';\n\n",
    "\nimport { validateDeck } from './validation';\nimport { isHiddenFromPlayers, resolvePlayerFacingCardId } from '../cards/visibility';\n\n"
   ],
   [
    "\n    } else if (full) {\n      // ⭐v6.738／v6.739：同一個「卡名＋卡包＋卡號」常有好幾個 id（規則欄位全同）⇒ 交給全站唯一的 canonicalCard\n      //   （排除下架卡後取最小 id；牌組編輯器的文字匯入用同一支，兩邊選到同一張）。卡名必須完全相同（admin 從嚴，不做卡名退回）。\n      const one = canonicalCard([...pool.values()].filter(c => c.name === full[2].trim() && c.setCode === full[3] && c.collectorNumber === full[4]));\n      cards = one ? [one] : [];\n    }\n",
    "\n    } else if (full) {\n      cards = [...pool.values()].filter(c => c.name === full[2].trim() && c.setCode === full[3] && c.collectorNumber === full[4] && !isHiddenFromPlayers(c.id));\n      // ⭐v6.738：同一個「卡名＋卡包＋卡號」官網常有好幾個 id（全卡庫 517 組；例：謝米 M2a 012/193 有 3 個、裁判 MC 711/742 有 2 個）。\n      //   這些 id 的規則欄位（HP、招式、特性、標記、弱點、撤退…）全部相同，只有 77 組繪師或卡圖不同 ⇒ 對戰上選哪個都一樣：\n      //   排除下架卡後固定取數字最小的（非純數字 id 退回字串比較），同一份牌表每次結果相同，不再當成「多個版本」擋下。\n      //   站長 2026-12-20 用牌組編輯器匯出的文字貼進 admin 預組匯入時被擋（牌組編輯器的文字匯入本來就接受）。\n      const key = (c: Card) => (/^\\d+$/.test(c.id) ? [0, Number(c.id), ''] as const : [1, 0, c.id] as const);\n      const before = (a: Card, b: Card) => { const x = key(a), y = key(b); return x[0] !== y[0] ? x[0] < y[0] : x[0] === 0 ? x[1] <= y[1] : x[2] <= y[2]; };\n      if (cards.length > 1) cards = [cards.reduce((a, b) => (before(a, b) ? a : b))];\n    }\n"
   ],
   [
    "\n      if (decks.some((d: any) => d.name === deck.name && !d.deleted)) throw new Error('已有同名預組，請改名或先下架');\n      // ⭐v6.739 站長：「越新的牌組應該要放在越上面」⇒ 新上架的放在目錄最前面（玩家端照目錄順序顯示）\n      decks.unshift({ ...deck, id: '__preset_admin_' + input.requestId, deleted: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });\n    } else if (input.action === 'move') {\n      // ⭐v6.739 站長：admin 可以調整預組順序（上架中、已下架的都可以），玩家端照這個順序顯示\n      const from = decks.findIndex((d: any) => d.id === input.id);\n      if (from < 0) throw new Error('找不到預組');\n      if (!Number.isInteger(input.to) || input.to < 0 || input.to >= decks.length) throw new Error('目標位置錯誤');\n      const [moved] = decks.splice(from, 1);\n      decks.splice(input.to, 0, moved);\n    } else if (input.action === 'sinkDeleted') {\n      // ⭐v6.739 站長：「為了美觀，把已經移除只剩還原的牌組移動到最後面」⇒ 已下架的全部移到最後（各自相對順序不變）\n      const live = decks.filter((d: any) => !d.deleted), gone = decks.filter((d: any) => d.deleted);\n      decks.splice(0, decks.length, ...live, ...gone);\n    } else {\n",
    "\n      if (decks.some((d: any) => d.name === deck.name && !d.deleted)) throw new Error('已有同名預組，請改名或先下架');\n      decks.push({ ...deck, id: '__preset_admin_' + input.requestId, deleted: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });\n    } else {\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.739';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.739';\n",
    "\n */\nexport const VERSION = '6.738';\n"
   ]
  ]
 },
 "src/routes/decks/+page.svelte": {
  "marker": "\n  import { filterPlayerSelectable, resolvePlayerFacingCardId } from '$lib/cards/visibility';\n  import { buildPrintingIndex, findPrinting, firstPrintingCard, otherPrintingLabels } from '$lib/cards/printing';   // ⭐v6.739 同一印刷對應哪張卡：全站唯一判準\n  import {\n",
  "pairs": [
   [
    "\n  import { filterPlayerSelectable, resolvePlayerFacingCardId } from '$lib/cards/visibility';\n  import { buildPrintingIndex, findPrinting, firstPrintingCard, otherPrintingLabels } from '$lib/cards/printing';   // ⭐v6.739 同一印刷對應哪張卡：全站唯一判準\n  import {\n",
    "\n  import { filterPlayerSelectable, resolvePlayerFacingCardId } from '$lib/cards/visibility';\n  import {\n"
   ],
   [
    "\n\n  /** 二級索引：`${setCode}-${collectorNumber}` → 該印刷的所有卡（供文字格式／官網代碼匯入用）。\n   *  ⭐v6.739：以前是「卡包-卡號 → 最後一張」，不看卡名（「樂園度假地 M-P-J M-P」被對成同卡號的勝利之證），\n   *  同一印刷多個 id 時也跟 admin 預組選的不同。查卡一律走 $lib/cards/printing 的 findPrinting（全站唯一判準）。 */\n  const poolBySetNum = $derived(buildPrintingIndex(pool));\n\n",
    "\n\n  /** 二級索引：`${setCode}-${collectorNumber}` → Card（供文字格式匯入用） */\n  const poolBySetNum = $derived(\n    new Map(pool.map((c) => [`${c.setCode}-${c.collectorNumber}`, c]))\n  );\n\n"
   ],
   [
    "\n        if (!card && e.setCode && e.collectorNumber) {\n          card = findPrinting(poolBySetNum, e.name, e.setCode, e.collectorNumber);\n        }\n",
    "\n        if (!card && e.setCode && e.collectorNumber) {\n          card = poolBySetNum.get(`${e.setCode}-${e.collectorNumber}`);\n        }\n"
   ],
   [
    "\n        const collectorNumber = mFull[4];\n        card = findPrinting(poolBySetNum, mFull[2], setCode, collectorNumber);\n        label = `${setCode} ${collectorNumber}`;\n",
    "\n        const collectorNumber = mFull[4];\n        card = poolBySetNum.get(`${setCode}-${collectorNumber}`);\n        label = `${setCode} ${collectorNumber}`;\n"
   ],
   [
    "\n          if (exact.length >= 1) {\n            card = firstPrintingCard(exact);   // ⭐v6.739：同印刷多 id 與主路徑選同一個\n            ambiguities.push({\n              name: nm,\n              used: `${card!.setCode} · ${card!.collectorNumber}（自動替代，原 ${setCode} ${collectorNumber} 不在牌池）`,\n              alternatives: otherPrintingLabels(exact, card),\n            });\n",
    "\n          if (exact.length >= 1) {\n            card = exact[0];\n            ambiguities.push({\n              name: nm,\n              used: `${card.setCode} · ${card.collectorNumber}（自動替代，原 ${setCode} ${collectorNumber} 不在牌池）`,\n              alternatives: exact.slice(1).map(c => `${c.setCode} · ${c.collectorNumber}`),\n            });\n"
   ],
   [
    "\n        } else {\n          // 多個版本：取第一張（⭐v6.739：同印刷多 id 時用中央 firstPrintingCard 固定選同一個），並收集歧義提示\n          card = firstPrintingCard(exact);\n          // ⭐v6.739：同名的卡其實都是同一個印刷（只是官網給了多個 id）⇒ 沒有真的歧義，不跳確認視窗\n          const others = otherPrintingLabels(exact, card);\n          if (others.length > 0) ambiguities.push({\n            name,\n            used: `${card!.setCode} · ${card!.collectorNumber}`,\n            alternatives: others,\n          });\n",
    "\n        } else {\n          // 多個版本：取第一張，並收集歧義提示\n          card = exact[0];\n          ambiguities.push({\n            name,\n            used: `${exact[0].setCode} · ${exact[0].collectorNumber}`,\n            alternatives: exact.slice(1).map(c => `${c.setCode} · ${c.collectorNumber}`),\n          });\n"
   ],
   [
    "\n        const collectorNumber = mNoCount[3];\n        card = findPrinting(poolBySetNum, name, setCode, collectorNumber);\n        label = `${setCode} ${collectorNumber}`;\n",
    "\n        const collectorNumber = mNoCount[3];\n        card = poolBySetNum.get(`${setCode}-${collectorNumber}`);\n        label = `${setCode} ${collectorNumber}`;\n"
   ],
   [
    "\n          const exact = pool.filter(c => c.name === name);\n          if (exact.length >= 1) card = firstPrintingCard(exact);   // ⭐v6.739\n        }\n",
    "\n          const exact = pool.filter(c => c.name === name);\n          if (exact.length >= 1) card = exact[0];\n        }\n"
   ],
   [
    "\n        countStr = mAdmin[5];\n        card = findPrinting(poolBySetNum, name, setCode, collectorNumber);\n        label = `${setCode} ${collectorNumber}`;\n",
    "\n        countStr = mAdmin[5];\n        card = poolBySetNum.get(`${setCode}-${collectorNumber}`);\n        label = `${setCode} ${collectorNumber}`;\n"
   ],
   [
    "\n          if (exact.length >= 1) {\n            card = firstPrintingCard(exact);   // ⭐v6.739\n            ambiguities.push({\n              name,\n              used: `${card!.setCode} · ${card!.collectorNumber}（自動替代，原 ${setCode}-${collectorNumber} 不在牌池）`,\n              alternatives: otherPrintingLabels(exact, card),\n            });\n",
    "\n          if (exact.length >= 1) {\n            card = exact[0];\n            ambiguities.push({\n              name,\n              used: `${card.setCode} · ${card.collectorNumber}（自動替代，原 ${setCode}-${collectorNumber} 不在牌池）`,\n              alternatives: exact.slice(1).map(c => `${c.setCode} · ${c.collectorNumber}`),\n            });\n"
   ],
   [
    "\n        + ambiguities.map(a =>\n            `• ${a.name}\\n   使用：${a.used}` + (a.alternatives.length ? `\\n   其他版本：${a.alternatives.join(', ')}` : '')\n          ).join('\\n\\n')\n",
    "\n        + ambiguities.map(a =>\n            `• ${a.name}\\n   使用：${a.used}\\n   其他版本：${a.alternatives.join(', ')}`\n          ).join('\\n\\n')\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.684</span> <b>修正招式丟棄多單位能量的選擇</b><br>部分招式現在能正確選擇同時提供多個能量的卡。</summary>\n        <div class=\"log-body\">選擇丟棄指定個數時，整張特殊能量所提供的單位可超過需求，選中的卡片張數仍受限制。撤退選擇無法支付時可在原視窗重選。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.683</span> <b>撤退時可以選擇要丟棄哪一張特殊能量</b><br>身上附有兩種不同的特殊能量時，撤退會讓玩家選要丟哪一張，不會自動丟棄。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.684</span> <b>修正招式丟棄多單位能量的選擇</b><br>部分招式現在能正確選擇同時提供多個能量的卡。</summary>\n        <div class=\"log-body\">選擇丟棄指定個數時，整張特殊能量所提供的單位可超過需求，選中的卡片張數仍受限制。撤退選擇無法支付時可在原視窗重選。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.683</span> <b>撤退時可以選擇要丟棄哪一張特殊能量</b><br>身上附有兩種不同的特殊能量時，撤退會讓玩家選要丟哪一張，不會自動丟棄。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.683</span> <b>撤退時可以選擇要丟棄哪一張特殊能量</b><br>身上附有兩種不同的特殊能量時，撤退會讓玩家選要丟哪一張，不會自動丟棄。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.722\"><p>錦標賽與一般對戰共用卡圖重試。當部分卡圖長時間沒有回應，系統會分批切換圖片來源，無須等待下個回合。</p></div>\n<div class=\"log-body\" data-ver=\"v6.720\"><ul><li>🔒 只是提示：同名玩家或配對剛更新時，按下去由伺服器判斷，能看的就直接開啟。</li><li>本輪已棄賽的玩家不受回放上鎖限制。</li><li>對局結束時下載復盤若遇到上鎖或需要登入，會顯示對應的說明。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.722\"><p>錦標賽與一般對戰共用卡圖重試。當部分卡圖長時間沒有回應，系統會分批切換圖片來源，無須等待下個回合。</p></div>\n<div class=\"log-body\" data-ver=\"v6.720\"><ul><li>🔒 只是提示：同名玩家或配對剛更新時，按下去由伺服器判斷，能看的就直接開啟。</li><li>本輪已棄賽的玩家不受回放上鎖限制。</li><li>對局結束時下載復盤若遇到上鎖或需要登入，會顯示對應的說明。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.720\"><ul><li>🔒 只是提示：同名玩家或配對剛更新時，按下去由伺服器判斷，能看的就直接開啟。</li><li>本輪已棄賽的玩家不受回放上鎖限制。</li><li>對局結束時下載復盤若遇到上鎖或需要登入，會顯示對應的說明。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.685\">含傳說的山頂、傳說的海溝或傳說的熔岩洞的牌組投稿時，兩個半張卡號會正確保存。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.685\">含傳說的山頂、傳說的海溝或傳說的熔岩洞的牌組投稿時，兩個半張卡號會正確保存。</div>\n<div class=\"log-body\" data-ver=\"v6.684\">選擇丟棄指定個數時，整張特殊能量所提供的單位可超過需求，選中的卡片張數仍受限制。撤退選擇無法支付時可在原視窗重選。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.739</span> <b>手機帳號鈕連點可以關閉選單、牌組文字匯入對錯卡修正、新預組排在最上面</b><br>iPhone 連點帳號鈕不再關不掉；文字匯入不會把樂園度假地對成勝利之證；新上架的預組排在最上面。</summary>\n        <div class=\"log-body\"><ul><li>📱 iPhone 上重複點右下角的帳號鈕，選單會正常打開、關閉，不會關不掉。</li><li>🧾 牌組編輯器的文字匯入會比對卡名：「樂園度假地 M-P-J M-P」不再被對成同卡號的「勝利之證」；同一張卡有多個編號時，固定選同一個。</li><li>🆕 新上架的預設牌組排在清單最上面，預組清單的順序也可以由管理員調整。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.737</span> <b>修正牌組公佈欄明細的說明有長網址時，視窗可以左右滑</b><br>牌組公佈欄明細視窗裡的長網址會自動換行。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.739</span> <b>手機帳號鈕連點可以關閉選單、牌組文字匯入對錯卡修正、新預組排在最上面</b><br>iPhone 連點帳號鈕不再關不掉；文字匯入不會把樂園度假地對成勝利之證；新上架的預組排在最上面。</summary>\n        <div class=\"log-body\"><ul><li>📱 iPhone 上重複點右下角的帳號鈕，選單會正常打開、關閉，不會關不掉。</li><li>🧾 牌組編輯器的文字匯入會比對卡名：「樂園度假地 M-P-J M-P」不再被對成同卡號的「勝利之證」；同一張卡有多個編號時，固定選同一個。</li><li>🆕 新上架的預設牌組排在清單最上面，預組清單的順序也可以由管理員調整。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.737</span> <b>修正牌組公佈欄明細的說明有長網址時，視窗可以左右滑</b><br>牌組公佈欄明細視窗裡的長網址會自動換行。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.737</span> <b>修正牌組公佈欄明細的說明有長網址時，視窗可以左右滑</b><br>牌組公佈欄明細視窗裡的長網址會自動換行。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.722\">\n        <summary><span class=\"ver-badge\">v6.722</span> <b>修正手機對戰卡圖長時間未顯示</b><br>卡圖請求卡住時會自動切換備援來源。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.722</span> <b>修正手機對戰卡圖長時間未顯示</b><br>卡圖請求卡住時會自動切換備援來源。</summary>\n        <div class=\"log-body\"><p>錦標賽與一般對戰共用卡圖重試。當部分卡圖長時間沒有回應，系統會分批切換圖片來源，無須等待下個回合。</p></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.684\">\n        <summary><span class=\"ver-badge\">v6.684</span> <b>修正招式丟棄多單位能量的選擇</b><br>部分招式現在能正確選擇同時提供多個能量的卡。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.739\n",
  "pairs": [
   [
    "6.739\n",
    "6.738\n"
   ]
  ]
 }
};

export function revertV6739IfPresent(path, source) {
  const edit = V6739_EDITS[path];
  let text = revertV6740IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6739 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
