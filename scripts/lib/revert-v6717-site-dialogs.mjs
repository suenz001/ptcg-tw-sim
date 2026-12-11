// v6.717 歷史守衛的精確還原，逐區塊回到 v6.716（工具產生：比對 BASE blob 與本版，當場驗證可逐位元還原）。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6718IfPresent } from './revert-v6718-hard-refresh-text.mjs';

export const V6717_PAIRS = {
 "oracle-admin/admin.html": [
  [
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.717';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.716';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
  ]
 ],
 "src/lib/game/battle-dialog.ts": [
  [
   "//   ・confirm：按「確定」⇒ true；按「取消」、按 Esc、或視窗被清掉 ⇒ false。alert：任何關閉方式都 resolve。\n//   ・⭐v6.717 全站共用：對戰頁掛自己的一份，其他頁由 +layout 掛（兩者依路由互斥，同一時間只有一份）。\n//   ・clearBattleDialogs()：離開對戰頁時呼叫，把還沒回答的全部當成「取消」結束（不會留下永遠 pending 的 Promise）。\n",
   "//   ・confirm：按「確定」⇒ true；按「取消」、按 Esc、或視窗被清掉 ⇒ false。alert：任何關閉方式都 resolve。\n//   ・clearBattleDialogs()：離開對戰頁時呼叫，把還沒回答的全部當成「取消」結束（不會留下永遠 pending 的 Promise）。\n"
  ],
  [
   "\nexport type BattleDialogKind = 'alert' | 'confirm' | 'prompt';   // ⭐v6.717 prompt：取代 window.prompt（牌組頁貼官網代碼）\nexport interface BattleDialogItem {\n",
   "\nexport type BattleDialogKind = 'alert' | 'confirm';\nexport interface BattleDialogItem {\n"
  ],
  [
   "  danger: boolean;\n  /** prompt 專用：輸入框的提示字與預設值 */\n  placeholder: string;\n  defaultValue: string;\n}\nexport interface BattleDialogOptions { title?: string; okText?: string; cancelText?: string; danger?: boolean; placeholder?: string; defaultValue?: string }\n\n",
   "  danger: boolean;\n}\nexport interface BattleDialogOptions { title?: string; okText?: string; cancelText?: string; danger?: boolean }\n\n"
  ],
  [
   "let _pending: Pending[] = [];\n/** ⭐v6.717 目前掛著的畫面元件數（BattleDialog 掛上 +1、拿掉 -1）。0 ⇒ 沒有人能顯示 ⇒ 退回瀏覽器原生視窗（審查 P3：\n *  「強制更新」是玩家卡住時的自救鈕，不可以因為畫面沒掛上就按了沒反應）。 */\nlet _views = 0;\nconst _promptValues = new Map<number, string>();\nexport function registerBattleDialogView(): () => void { _views++; return () => { _views = Math.max(0, _views - 1); }; }\nfunction _nativeFallback(kind: BattleDialogKind, message: string, opts: BattleDialogOptions): { ok: boolean; value: string } | null {\n  if (_views > 0 || typeof window === 'undefined') return null;\n  try {\n    if (kind === 'alert') { window.alert(message); return { ok: true, value: '' }; }\n    if (kind === 'confirm') return { ok: window.confirm(message), value: '' };\n    const v = window.prompt(message, opts.defaultValue ?? '');\n    return { ok: v !== null, value: v ?? '' };\n  } catch { return null; }\n}\n/** 目前要顯示的那一則（佇列頭）；沒有就是 null。 */\n",
   "let _pending: Pending[] = [];\n/** 目前要顯示的那一則（佇列頭）；沒有就是 null。 */\n"
  ],
  [
   "    message: String(message ?? ''),\n    title: opts.title ?? (kind === 'alert' ? '提示' : '請確認'),\n    okText: opts.okText ?? (kind === 'alert' ? '知道了' : '確定'),\n    cancelText: opts.cancelText ?? '取消',\n    danger: !!opts.danger,\n    placeholder: opts.placeholder ?? '',\n    defaultValue: opts.defaultValue ?? '',\n  };\n",
   "    message: String(message ?? ''),\n    title: opts.title ?? (kind === 'confirm' ? '請確認' : '提示'),\n    okText: opts.okText ?? (kind === 'confirm' ? '確定' : '知道了'),\n    cancelText: opts.cancelText ?? '取消',\n    danger: !!opts.danger,\n  };\n"
  ],
  [
   "    && p.item.okText === item.okText && p.item.cancelText === item.cancelText && p.item.danger === item.danger);\n  if (dup) return kind === 'alert' ? dup.promise : Promise.resolve(false);   // prompt 同 confirm\n  const native = _nativeFallback(kind, item.message, opts);\n  if (native) { if (kind === 'prompt' && native.ok) _promptValues.set(item.id, native.value); return Promise.resolve(kind === 'alert' ? true : native.ok); }\n  let resolve!: (v: boolean) => void;\n",
   "    && p.item.okText === item.okText && p.item.cancelText === item.cancelText && p.item.danger === item.danger);\n  if (dup) return kind === 'confirm' ? Promise.resolve(false) : dup.promise;\n  let resolve!: (v: boolean) => void;\n"
  ],
  [
   "\n/** 取代 window.prompt()：按確定 ⇒ 輸入的文字（可能是空字串）；取消／Esc／被清掉 ⇒ null。 */\nexport function uiPrompt(message: string, opts?: BattleDialogOptions): Promise<string | null> {\n  const before = _seq;\n  const p = _push('prompt', message, opts);\n  const id = _seq === before ? null : _seq;   // 去重時沒有新的一則 ⇒ 直接當取消\n  return p.then((ok) => {\n    if (id === null || !ok) { if (id !== null) _promptValues.delete(id); return null; }\n    const v = _promptValues.get(id) ?? '';\n    _promptValues.delete(id);\n    return v;\n  });\n}\n\n/** 畫面元件回報「這一則的答案」。id 對不上（已經被清掉或已回答）⇒ 忽略（重複點擊不會誤答下一則）。\n *  value：prompt 的輸入內容（其他種類忽略）。 */\nexport function settleBattleDialog(id: number, ok: boolean, value?: string): void {\n  const head = _pending[0];\n",
   "\n/** 畫面元件回報「這一則的答案」。id 對不上（已經被清掉或已回答）⇒ 忽略（重複點擊不會誤答下一則）。 */\nexport function settleBattleDialog(id: number, ok: boolean): void {\n  const head = _pending[0];\n"
  ],
  [
   "  _publish();\n  if (head.item.kind === 'prompt' && ok) _promptValues.set(id, String(value ?? ''));\n  head.resolve(head.item.kind === 'alert' ? true : ok);\n}\n",
   "  _publish();\n  head.resolve(head.item.kind === 'confirm' ? ok : true);\n}\n"
  ],
  [
   "  _publish();\n  for (const p of all) p.resolve(p.item.kind === 'alert');   // confirm／prompt ⇒ 取消\n}\n",
   "  _publish();\n  for (const p of all) p.resolve(p.item.kind === 'confirm' ? false : true);\n}\n"
  ]
 ],
 "src/lib/route-titles.ts": [
  [
   "}\n\n/** ⭐v6.717 頁內確認視窗由頁面自己掛的路由：對戰頁 /game，以及錦標賽 /tournament（它就是 <GamePage tournamentMode />）；\n *  其餘由 +layout 掛一份。兩者互斥 ⇒ 同時只有一份（審查 P2：漏掉 /tournament 會疊兩個視窗）。 */\nexport function isBattleDialogHostedByPage(pathname: string, basePath: string): boolean {\n  let p = String(pathname || '');\n  if (basePath && p.startsWith(basePath)) p = p.slice(basePath.length);\n  p = p.replace(/\\.html$/, '').replace(/\\/+$/, '');\n  return p === '/game' || p.startsWith('/game/') || p === '/tournament' || p.startsWith('/tournament/');\n}\n",
   "}\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " */\nexport const VERSION = '6.717';\n",
   " */\nexport const VERSION = '6.716';\n"
  ]
 ],
 "src/routes/+layout.svelte": [
  [
   "  import { isChunkLoadError } from '$lib/sw-policy';\n  import { afterNavigate, beforeNavigate } from '$app/navigation';\n  import { base } from '$app/paths';\n",
   "  import { isChunkLoadError } from '$lib/sw-policy';\n  import { afterNavigate } from '$app/navigation';\n  import { base } from '$app/paths';\n"
  ],
  [
   "  import { VERSION } from '$lib/version';\n  import { routeTitleFor } from '$lib/route-titles';\n  // ⭐v6.717 頁內確認／提示視窗全站共用（取代原生 alert／confirm／prompt）：對戰頁自己掛一份，其他頁由這裡掛（依路由互斥）\n  import BattleDialog from './game/BattleDialog.svelte';\n  import { clearBattleDialogs } from '$lib/game/battle-dialog';\n  import { isBattleDialogHostedByPage } from '$lib/route-titles';   // ⭐v6.716 沒有自己設標題的頁面，換頁時統一設定分頁標題\n  import { showTopBar, isThemedRoute, isLobbyRoute, applyTheme, setTheme, followSystemTheme, trackWideAttr, type UiTheme } from '$lib/site-theme';\n",
   "  import { VERSION } from '$lib/version';\n  import { routeTitleFor } from '$lib/route-titles';   // ⭐v6.716 沒有自己設標題的頁面，換頁時統一設定分頁標題\n  import { showTopBar, isThemedRoute, isLobbyRoute, applyTheme, setTheme, followSystemTheme, trackWideAttr, type UiTheme } from '$lib/site-theme';\n"
  ],
  [
   "  afterNavigate((nav) => { try { curPath = (nav.to && nav.to.url && nav.to.url.pathname) || location.pathname; } catch { /* 維持原值 */ } });\n  // ⭐v6.717 要換到別的頁面（路徑變了；同一頁只改查詢字串不算）⇒ 還沒回答的確認視窗一律當取消，不會跟到下一頁。\n  //   在 beforeNavigate 清（離開之前）：新頁面一進來就跳的視窗不會被誤清（審查 P3）。\n  //   ⚠ 將來若有頁面在 beforeNavigate 取消導覽：被清掉的視窗等同按了取消，玩家重按一次即可，不會誤執行動作。\n  beforeNavigate((nav) => { try { const p = nav.to && nav.to.url && nav.to.url.pathname; if (p && p !== location.pathname) clearBattleDialogs(); } catch { /* 清不掉不影響頁面 */ } });\n  afterNavigate((nav) => { try { const t = routeTitleFor((nav.to && nav.to.url && nav.to.url.pathname) || location.pathname, base); if (t) document.title = t; } catch { /* 標題設不了不影響頁面 */ } });\n",
   "  afterNavigate((nav) => { try { curPath = (nav.to && nav.to.url && nav.to.url.pathname) || location.pathname; } catch { /* 維持原值 */ } });\n  afterNavigate((nav) => { try { const t = routeTitleFor((nav.to && nav.to.url && nav.to.url.pathname) || location.pathname, base); if (t) document.title = t; } catch { /* 標題設不了不影響頁面 */ } });\n"
  ],
  [
   "{@render children()}\n{#if !isBattleDialogHostedByPage(curPath, base)}<BattleDialog />{/if}\n\n",
   "{@render children()}\n\n"
  ]
 ],
 "src/routes/+page.svelte": [
  [
   "<script lang=\"ts\">\n  import { uiConfirm } from '$lib/game/battle-dialog';   // ⭐v6.717 原生 confirm 換成頁內視窗（畫面由 +layout 掛）\n  import { pageScrollLock } from '$lib/page-scroll-lock'; // ⭐v6.457 彈出視窗開著時手機不捲到背景（中央）\n",
   "<script lang=\"ts\">\n  import { pageScrollLock } from '$lib/page-scroll-lock'; // ⭐v6.457 彈出視窗開著時手機不捲到背景（中央）\n"
  ],
  [
   "    if (hardRefreshing) return;\n    const ok = await uiConfirm('將清除瀏覽器快取並重新載入網頁，取得最新版本。\\n\\n✅ 您的牌組與帳號資料會保留\\n❌ 暫存的網頁 / 程式 / 圖檔會清除\\n\\n確定要強制更新嗎？', { title: '強制更新', okText: '清除並重新載入' });\n    if (!ok || hardRefreshing) return;   // ⭐v6.717 頁內視窗不凍結頁面 ⇒ 確定時再檢查一次\n    hardRefreshing = true;\n",
   "    if (hardRefreshing) return;\n    const ok = confirm('將清除瀏覽器快取並重新載入網頁，取得最新版本。\\n\\n✅ 您的牌組與帳號資料會保留\\n❌ 暫存的網頁 / 程式 / 圖檔會清除\\n\\n確定要強制更新嗎？');\n    if (!ok) return;\n    hardRefreshing = true;\n"
  ]
 ],
 "src/routes/deck-posts/+page.svelte": [
  [
   "  import PageHeader from '$lib/ui/PageHeader.svelte';   // ⭐v6.507 全站頁首統一\n  import { uiConfirm } from '$lib/game/battle-dialog';   // ⭐v6.717 原生 confirm 換成頁內視窗\n  import { pageScrollLock } from '$lib/page-scroll-lock'; // ⭐v6.457 彈出視窗開著時手機不捲到背景（中央）\n",
   "  import PageHeader from '$lib/ui/PageHeader.svelte';   // ⭐v6.507 全站頁首統一\n  import { pageScrollLock } from '$lib/page-scroll-lock'; // ⭐v6.457 彈出視窗開著時手機不捲到背景（中央）\n"
  ],
  [
   "    const post = openPost; if (!post || dprBusy) return;\n    if (!(await uiConfirm('確定要移除這份對戰紀錄嗎？移除後其他玩家就看不到了。', { okText: '刪除', danger: true }))) return;\n    if (dprBusy || openPost !== post) return;   // ⭐v6.717 視窗開著時換了牌組或已在處理 ⇒ 不送\n    dprBusy = id; dprMsg = '';\n",
   "    const post = openPost; if (!post || dprBusy) return;\n    if (!confirm('確定要移除這份對戰紀錄嗎？移除後其他玩家就看不到了。')) return;\n    dprBusy = id; dprMsg = '';\n"
  ],
  [
   "    const target = myPosts.find((x) => x.id === id);\n    if (!(await uiConfirm('確定要刪除「' + (target ? target.deckName : '這篇投稿') + '」嗎？\\n\\n'\n      + '刪除後其他玩家就看不到了，讚數與收藏數也會歸零。重新投稿會從零開始計算，無法復原。', { okText: '刪除投稿', danger: true }))) return;\n    if (!canPost || deleteBusy) return;   // ⭐v6.717 視窗開著時已登出或正在刪別篇 ⇒ 不送\n    deleteBusy = id;\n",
   "    const target = myPosts.find((x) => x.id === id);\n    if (!confirm('確定要刪除「' + (target ? target.deckName : '這篇投稿') + '」嗎？\\n\\n'\n      + '刪除後其他玩家就看不到了，讚數與收藏數也會歸零。重新投稿會從零開始計算，無法復原。')) return;\n    deleteBusy = id;\n"
  ],
  [
   "    if (!canPost || commentDeleteBusy) return;\n    if (!(await uiConfirm('確定要刪除這則留言嗎？刪除後無法復原。', { okText: '刪除', danger: true }))) return;\n    if (!canPost || commentDeleteBusy) return;   // ⭐v6.717 視窗開著時已登出或正在刪別則 ⇒ 不送\n    const p = openPost;\n",
   "    if (!canPost || commentDeleteBusy) return;\n    if (!confirm('確定要刪除這則留言嗎？刪除後無法復原。')) return;\n    const p = openPost;\n"
  ]
 ],
 "src/routes/decks/+page.svelte": [
  [
   "  import { authUiState, createAuthGeneration, googleAuthBusy, googleAuthRevision } from '$lib/auth/google-auth';\n  // ⭐v6.717 原生 alert／confirm／prompt 全部換成頁內視窗（佇列唯一一份；畫面由 +layout 掛）\n  import { uiAlert, uiConfirm, uiPrompt } from '$lib/game/battle-dialog';\n  import { auth } from '$lib/firebase';\n",
   "  import { authUiState, createAuthGeneration, googleAuthBusy, googleAuthRevision } from '$lib/auth/google-auth';\n  import { auth } from '$lib/firebase';\n"
  ],
  [
   "  let recoveryCount = $state(0);\n  async function downloadLocalRecovery() {\n    if (!(await uiConfirm('請確認這是自己的裝置與牌組。下載保留的本機牌組備份？', { okText: '下載' }))) return;\n    // ⭐v6.717 確定之後才讀（視窗開著時可能換了帳號）\n    const records = readLocalRecovery().filter((r) => !r.memberOnly || r.sourceUid === firebaseUser?.uid);\n    const blob = new Blob([JSON.stringify({ recoveryVersion: 1, records }, null, 2)], { type: 'application/json' });\n",
   "  let recoveryCount = $state(0);\n  function downloadLocalRecovery() {\n    const records = readLocalRecovery().filter((r) => !r.memberOnly || r.sourceUid === firebaseUser?.uid);\n    if (!confirm('請確認這是自己的裝置與牌組。下載保留的本機牌組備份？')) return;\n    const blob = new Blob([JSON.stringify({ recoveryVersion: 1, records }, null, 2)], { type: 'application/json' });\n"
  ],
  [
   "    if (!deckSaved || !favSaved) {\n      void uiAlert(localSaveError || '本機儲存失敗'); return;\n    }\n    if (!isMemberUser(firebaseUser)) {\n      syncStatus = 'idle'; syncError = null;\n      void uiAlert('已保存於此瀏覽器本機；登入或建立帳號後可同步跨裝置使用。'); return;\n    }\n",
   "    if (!deckSaved || !favSaved) {\n      alert(localSaveError || '本機儲存失敗'); return;\n    }\n    if (!isMemberUser(firebaseUser)) {\n      syncStatus = 'idle'; syncError = null;\n      alert('已保存於此瀏覽器本機；登入或建立帳號後可同步跨裝置使用。'); return;\n    }\n"
  ],
  [
   "    // >>> v6704-favorite-write-reduction\n    if (syncError || localSaveError) void uiAlert(syncError || localSaveError);\n    else void uiAlert(uploaded.length || deleted.length || favoritesUploaded ? '已將本次修改存檔至雲端。' : '沒有需要存檔的變更。');\n    // <<< v6704-favorite-write-reduction\n",
   "    // >>> v6704-favorite-write-reduction\n    if (syncError || localSaveError) alert(syncError || localSaveError);\n    else alert(uploaded.length || deleted.length || favoritesUploaded ? '已將本次修改存檔至雲端。' : '沒有需要存檔的變更。');\n    // <<< v6704-favorite-write-reduction\n"
  ],
  [
   "  async function loadAllDecksFromCloud() {\n    if (!isMemberUser(firebaseUser)) { void uiAlert('請先登入或建立帳號再從雲端讀取。'); return; }\n    if (!(await uiConfirm('從雲端重新比對牌組？本機尚未同步的修改會保留並一起同步。', { okText: '從雲端讀取' }))) return;\n    if (!isMemberUser(firebaseUser)) return;   // ⭐v6.717 視窗開著時登出了 ⇒ 不讀\n    await retryMemberSync();\n",
   "  async function loadAllDecksFromCloud() {\n    if (!isMemberUser(firebaseUser)) { alert('請先登入或建立帳號再從雲端讀取。'); return; }\n    if (!confirm('從雲端重新比對牌組？本機尚未同步的修改會保留並一起同步。')) return;\n    await retryMemberSync();\n"
  ],
  [
   "\n  async function removeDeck(id: string) {\n    if (!(await uiConfirm('確定要刪除這個牌組嗎？', { okText: '刪除', danger: true }))) return;\n    if (!decks.some((d) => d.id === id)) return;   // ⭐v6.717 視窗開著時這副已經不在（雲端同步、別的分頁）⇒ 不動\n    const res = deleteDeckChecked(id);\n",
   "\n  function removeDeck(id: string) {\n    if (!confirm('確定要刪除這個牌組嗎？')) return;\n    const res = deleteDeckChecked(id);\n"
  ],
  [
   "      if (isAceSpec(card)) {\n        void uiAlert('一副牌最多只能放 1 張 ACE SPEC 卡。');\n      } else if (!isBasicEnergy(card)) {\n",
   "      if (isAceSpec(card)) {\n        alert('一副牌最多只能放 1 張 ACE SPEC 卡。');\n      } else if (!isBasicEnergy(card)) {\n"
  ],
  [
   "        //   玩家才看得懂「我明明只放了 1 張（烏羽）為什麼滿了」。\n        void uiAlert(`同名卡片「${sameNameKey(card.name)}」已達 4 張上限（目前 ${total} 張，跨版本/招式/藝術版本累計）`);\n      }\n",
   "        //   玩家才看得懂「我明明只放了 1 張（烏羽）為什麼滿了」。\n        alert(`同名卡片「${sameNameKey(card.name)}」已達 4 張上限（目前 ${total} 張，跨版本/招式/藝術版本累計）`);\n      }\n"
  ],
  [
   "    if (partnerId && remaining < 2) {\n      void uiAlert(`「${card.name}」的左右兩張要成套加入（一次 2 張），目前剩餘容量不足。`);\n      return;\n",
   "    if (partnerId && remaining < 2) {\n      alert(`「${card.name}」的左右兩張要成套加入（一次 2 張），目前剩餘容量不足。`);\n      return;\n"
  ],
  [
   "\n  async function clearDeck() {\n    if (!active || isPresetActive) return;\n    const targetId = active.id;\n    if (!(await uiConfirm('清空此牌組？', { okText: '清空', danger: true }))) return;\n    if (!active || isPresetActive || active.id !== targetId) return;   // ⭐v6.717 視窗開著時換了牌組 ⇒ 不清別副\n    const updated = { ...active, entries: [] };\n",
   "\n  function clearDeck() {\n    if (!active || isPresetActive) return;\n    if (!confirm('清空此牌組？')) return;\n    const updated = { ...active, entries: [] };\n"
  ],
  [
   "        if (!saved.every((d: any) => typeof d?.name === 'string' && Array.isArray(d.entries))) throw new Error('備份格式不正確');\n        if (!(await uiConfirm(`將備份中的 ${saved.length} 副牌組複製至目前帳號／本機？請確認這些牌組屬於自己。`, { okText: '複製進來' }))) return;\n        for (const d of saved) { const incoming = { ...newDeck(d.name), entries: d.entries, notes: d.notes, ...(normalizeDeckCoinPref(d.coinPref) ? { coinPref: normalizeDeckCoinPref(d.coinPref) } : {}) }; addDeckOnTop(incoming); setDirty(incoming.id); }\n",
   "        if (!saved.every((d: any) => typeof d?.name === 'string' && Array.isArray(d.entries))) throw new Error('備份格式不正確');\n        if (!confirm(`將備份中的 ${saved.length} 副牌組複製至目前帳號／本機？請確認這些牌組屬於自己。`)) return;\n        for (const d of saved) { const incoming = { ...newDeck(d.name), entries: d.entries, notes: d.notes, ...(normalizeDeckCoinPref(d.coinPref) ? { coinPref: normalizeDeckCoinPref(d.coinPref) } : {}) }; addDeckOnTop(incoming); setDirty(incoming.id); }\n"
  ],
  [
   "      if (!parsed || !Array.isArray(parsed.entries) || typeof parsed.name !== 'string') {\n        void uiAlert('檔案格式不正確');\n        return;\n",
   "      if (!parsed || !Array.isArray(parsed.entries) || typeof parsed.name !== 'string') {\n        alert('檔案格式不正確');\n        return;\n"
  ],
  [
   "    } catch (e) {\n      void uiAlert(`匯入失敗：${e instanceof Error ? e.message : String(e)}`);\n    }\n",
   "    } catch (e) {\n      alert(`匯入失敗：${e instanceof Error ? e.message : String(e)}`);\n    }\n"
  ],
  [
   "      await navigator.clipboard.writeText(textExportContent);\n      void uiAlert('已複製到剪貼簿！');\n    } catch {\n      void uiAlert('複製失敗，請手動選取文字複製。');\n    }\n",
   "      await navigator.clipboard.writeText(textExportContent);\n      alert('已複製到剪貼簿！');\n    } catch {\n      alert('複製失敗，請手動選取文字複製。');\n    }\n"
  ],
  [
   "    if (twCodeImportLoading) return;\n    if (!active) { void uiAlert('請先建立或選擇一個牌組'); return; }\n    if (active.preset) { void uiAlert('內建牌組不可覆寫，請先複製到我的牌組再匯入'); return; }\n    const code = ((await uiPrompt('貼上台灣官網牌組代碼\\n（格式：XXXXXX-XXXXXX-XXXXXX，例如 BYkvfk-zjikXf-SGtfpc）', { title: '從官網代碼匯入', okText: '匯入', placeholder: 'XXXXXX-XXXXXX-XXXXXX' })) ?? '').trim();\n    if (!code) return;\n    if (twCodeImportLoading || !active || active.preset) return;   // ⭐v6.717 視窗開著時已在匯入、或換成內建牌組 ⇒ 不做\n    if (!/^[A-Za-z0-9]{6}-[A-Za-z0-9]{6}-[A-Za-z0-9]{6}$/.test(code)) {\n      void uiAlert('代碼格式錯誤！正確格式：XXXXXX-XXXXXX-XXXXXX（3 段，每段 6 個英數字）');\n      return;\n",
   "    if (twCodeImportLoading) return;\n    if (!active) { alert('請先建立或選擇一個牌組'); return; }\n    if (active.preset) { alert('內建牌組不可覆寫，請先複製到我的牌組再匯入'); return; }\n    const code = (window.prompt('貼上台灣官網牌組代碼\\n（格式：XXXXXX-XXXXXX-XXXXXX，例如 BYkvfk-zjikXf-SGtfpc）') ?? '').trim();\n    if (!code) return;\n    if (!/^[A-Za-z0-9]{6}-[A-Za-z0-9]{6}-[A-Za-z0-9]{6}$/.test(code)) {\n      alert('代碼格式錯誤！正確格式：XXXXXX-XXXXXX-XXXXXX（3 段，每段 6 個英數字）');\n      return;\n"
  ],
  [
   "    }\n    const apiUrl = (((import.meta as unknown) as { env?: { VITE_ORACLE_API_URL?: string } }).env?.VITE_ORACLE_API_URL) || '';\n    if (!apiUrl) {\n      void uiAlert('Oracle API 未設定 — 此功能僅在 Oracle 站台 (www.ptcg-tw-sim.com) 可用');\n      return;\n    }\n    twCodeImportLoading = true;\n",
   "    }\n    const apiUrl = (((import.meta as unknown) as { env?: { VITE_ORACLE_API_URL?: string } }).env?.VITE_ORACLE_API_URL) || '';\n    if (!apiUrl) {\n      alert('Oracle API 未設定 — 此功能僅在 Oracle 站台 (www.ptcg-tw-sim.com) 可用');\n      return;\n    }\n    twCodeImportLoading = true;\n"
  ],
  [
   "        const err = await r.json().catch(() => ({ error: r.statusText }));\n        void uiAlert(`匯入失敗：${err.error || r.statusText}`);\n        return;\n",
   "        const err = await r.json().catch(() => ({ error: r.statusText }));\n        alert(`匯入失敗：${err.error || r.statusText}`);\n        return;\n"
  ],
  [
   "      if (!data.entries || data.entries.length === 0) {\n        void uiAlert('官網回傳空牌組，代碼可能無效');\n        return;\n",
   "      if (!data.entries || data.entries.length === 0) {\n        alert('官網回傳空牌組，代碼可能無效');\n        return;\n"
  ],
  [
   "      if (matched.length === 0) {\n        void uiAlert('全部卡片都無法對應到本站資料庫，可能官網收錄但我們未爬到的版本');\n        return;\n      }\n      const proceed = unmatched.length === 0 || await uiConfirm(\n        `成功對應 ${matched.length} 種，但有 ${unmatched.length} 種未對應：\\n\\n${unmatched.slice(0, 8).join('\\n')}${unmatched.length > 8 ? `\\n…（共 ${unmatched.length} 種）` : ''}\\n\\n是否繼續匯入已對應的部分？`\n",
   "      if (matched.length === 0) {\n        alert('全部卡片都無法對應到本站資料庫，可能官網收錄但我們未爬到的版本');\n        return;\n      }\n      const proceed = unmatched.length === 0 || window.confirm(\n        `成功對應 ${matched.length} 種，但有 ${unmatched.length} 種未對應：\\n\\n${unmatched.slice(0, 8).join('\\n')}${unmatched.length > 8 ? `\\n…（共 ${unmatched.length} 種）` : ''}\\n\\n是否繼續匯入已對應的部分？`\n"
  ],
  [
   "        : '';\n      void uiAlert(`✅ 從官網代碼 ${code} 匯入 ${mergedEntries.length} 種卡 / 共 ${totalCards} 張 ${cachedNote}${subNote}`);\n    } catch (e) {\n      // v6.224：逾時被中止時給玩家看得懂的訊息，不顯示 AbortError 原文\n      if (e instanceof DOMException && e.name === 'AbortError') {\n        void uiAlert('匯入失敗：官網回應太慢，請稍後再試');\n        return;\n      }\n      void uiAlert(`匯入失敗：${e instanceof Error ? e.message : String(e)}`);\n    } finally {\n",
   "        : '';\n      alert(`✅ 從官網代碼 ${code} 匯入 ${mergedEntries.length} 種卡 / 共 ${totalCards} 張 ${cachedNote}${subNote}`);\n    } catch (e) {\n      // v6.224：逾時被中止時給玩家看得懂的訊息，不顯示 AbortError 原文\n      if (e instanceof DOMException && e.name === 'AbortError') {\n        alert('匯入失敗：官網回應太慢，請稍後再試');\n        return;\n      }\n      alert(`匯入失敗：${e instanceof Error ? e.message : String(e)}`);\n    } finally {\n"
  ],
  [
   "    if (twCodeExportLoading) return;\n    if (!active) { void uiAlert('請先選擇要匯出的牌組'); return; }\n    if (activeEntries.length === 0) { void uiAlert('牌組空白，無法匯出'); return; }\n    const totalCards = activeEntries.reduce((s, x) => s + x.entry.count, 0);\n",
   "    if (twCodeExportLoading) return;\n    if (!active) { alert('請先選擇要匯出的牌組'); return; }\n    if (activeEntries.length === 0) { alert('牌組空白，無法匯出'); return; }\n    const totalCards = activeEntries.reduce((s, x) => s + x.entry.count, 0);\n"
  ],
  [
   "      : `按確定後會把此牌組（${totalCards} 張）永久發行到台灣官網（每次匯出會產生新代碼），並回傳給你。\\n\\n確定繼續嗎？`;\n    if (!(await uiConfirm(warnMsg, { okText: '發行到官網' }))) return;\n    if (twCodeExportLoading || !active) return;   // ⭐v6.717 視窗開著時已在匯出 ⇒ 不重送\n    const apiUrl = (((import.meta as unknown) as { env?: { VITE_ORACLE_API_URL?: string } }).env?.VITE_ORACLE_API_URL) || '';\n    if (!apiUrl) {\n      void uiAlert('Oracle API 未設定 — 此功能僅在 Oracle 站台 (www.ptcg-tw-sim.com) 可用');\n      return;\n",
   "      : `按確定後會把此牌組（${totalCards} 張）永久發行到台灣官網（每次匯出會產生新代碼），並回傳給你。\\n\\n確定繼續嗎？`;\n    if (!window.confirm(warnMsg)) return;\n    const apiUrl = (((import.meta as unknown) as { env?: { VITE_ORACLE_API_URL?: string } }).env?.VITE_ORACLE_API_URL) || '';\n    if (!apiUrl) {\n      alert('Oracle API 未設定 — 此功能僅在 Oracle 站台 (www.ptcg-tw-sim.com) 可用');\n      return;\n"
  ],
  [
   "        const err = await r.json().catch(() => ({ error: r.statusText }));\n        void uiAlert(`匯出失敗：${err.error || r.statusText}`);\n        return;\n",
   "        const err = await r.json().catch(() => ({ error: r.statusText }));\n        alert(`匯出失敗：${err.error || r.statusText}`);\n        return;\n"
  ],
  [
   "      if (e instanceof DOMException && e.name === 'AbortError') {\n        void uiAlert('匯出失敗：官網或伺服器回應太慢，請稍後再試。\\n（若官網當時其實已完成發行，重試會多產生一份新的官網牌組紀錄）');\n        return;\n      }\n      void uiAlert(`匯出失敗：${e instanceof Error ? e.message : String(e)}`);\n    } finally {\n",
   "      if (e instanceof DOMException && e.name === 'AbortError') {\n        alert('匯出失敗：官網或伺服器回應太慢，請稍後再試。\\n（若官網當時其實已完成發行，重試會多產生一份新的官網牌組紀錄）');\n        return;\n      }\n      alert(`匯出失敗：${e instanceof Error ? e.message : String(e)}`);\n    } finally {\n"
  ],
  [
   "\n  async function importFromText() {\n    if (!importTextInput.trim()) return;\n",
   "\n  function importFromText() {\n    if (!importTextInput.trim()) return;\n"
  ],
  [
   "        + `\\n\\n若要使用特定版本，請改用「卡名 #cardId」格式（建議從官方網站透過書籤列匯入，會自動帶 cardId）。\\n\\n要繼續匯入嗎？`;\n      if (!(await uiConfirm(msg, { okText: '繼續匯入' }))) return;\n    }\n",
   "        + `\\n\\n若要使用特定版本，請改用「卡名 #cardId」格式（建議從官方網站透過書籤列匯入，會自動帶 cardId）。\\n\\n要繼續匯入嗎？`;\n      if (!confirm(msg)) return;\n    }\n"
  ],
  [
   "      const msg = `以下 ${errors.length} 張卡片找不到，是否繼續匯入其餘卡片？\\n\\n${errors.slice(0, 10).join('\\n')}${errors.length > 10 ? `\\n…（共 ${errors.length} 筆）` : ''}`;\n      if (!(await uiConfirm(msg, { okText: '匯入其餘卡片' }))) return;\n    }\n    if (entries.length === 0) { void uiAlert('沒有找到任何可匯入的卡片'); return; }\n\n",
   "      const msg = `以下 ${errors.length} 張卡片找不到，是否繼續匯入其餘卡片？\\n\\n${errors.slice(0, 10).join('\\n')}${errors.length > 10 ? `\\n…（共 ${errors.length} 筆）` : ''}`;\n      if (!confirm(msg)) return;\n    }\n    if (entries.length === 0) { alert('沒有找到任何可匯入的卡片'); return; }\n\n"
  ],
  [
   "      : '確定登出？登出後將以匿名模式繼續使用。';\n    if (!(await uiConfirm(msg, { okText: '登出' }))) return;\n    if ($googleAuthBusy) return;   // ⭐v6.717 視窗開著時已經在登入／登出中\n    _authSessionEpoch++;\n",
   "      : '確定登出？登出後將以匿名模式繼續使用。';\n    if (!confirm(msg)) return;\n    _authSessionEpoch++;\n"
  ],
  [
   "    const iso = isolateCrossAccountLocalStorage(null);\n    if (!iso.save.ok) { recordLocalSaveResult(iso.save, 'all'); void uiAlert(iso.save.error); return; }\n    decks = iso.isolatedDecks;\n",
   "    const iso = isolateCrossAccountLocalStorage(null);\n    if (!iso.save.ok) { recordLocalSaveResult(iso.save, 'all'); alert(iso.save.error); return; }\n    decks = iso.isolatedDecks;\n"
  ],
  [
   "              <li>把下面這個藍色按鈕<strong>用滑鼠拖曳到書籤列</strong>放開</li>\n              <!-- ⭐v6.717 誤點書籤按鈕的提醒改用頁內視窗：{@html} 裡的按鈕發出 bmclickhint 事件，這裡接住（原本是原生 alert） -->\n              <li class=\"bm-drag-wrapper\" onbmclickhint={() => void uiAlert('請將此按鈕用滑鼠拖到瀏覽器書籤列，不是點擊')}>\n                <!-- eslint-disable-next-line svelte/no-at-html-tags -->\n                {@html `<a class=\"bm-drag-btn\" href=\"javascript:(function(){const cs=document.querySelectorAll('%23decklistZoneCardContainer > .card');if(!cs.length){alert('找不到牌組，請在官方牌組構築頁執行');return;}const lines=[];cs.forEach(c=>{const n=c.dataset.cardName||'';const id=c.dataset.cardId||'';const k=c.children[1]%3F.innerText%3F.trim()||'1';lines.push(k+' '+n+(id%3F' %23'+id:''));});const text=lines.join('\\\\n');function done(ok){const w=document.createElement('div');w.style.cssText='position:fixed;top:20px;left:20px;right:20px;z-index:99999;background:%23fff;border:3px solid '+(ok%3F'%23228a3a':'%232a5aa0')+';padding:15px;box-shadow:0 8px 24px rgba(0,0,0,.3);font-family:system-ui;';w.innerHTML='<div style=%22font-weight:bold;margin-bottom:8px;color:'+(ok%3F'%23228a3a':'%232a5aa0')+';%22>'+(ok%3F'✅ 已自動複製 ':'⚠ 自動複製失敗，請手動 Ctrl%2BC — 共 ')+cs.length+' 種卡</div>';const ta=document.createElement('textarea');ta.value=text;ta.rows=Math.min(20,lines.length%2B1);ta.style.cssText='width:100%25;font-family:monospace;font-size:13px;padding:8px;border:1px solid %23aaa;box-sizing:border-box;';w.appendChild(ta);const btn=document.createElement('button');btn.innerText='關閉';btn.style.cssText='margin-top:8px;padding:6px 14px;cursor:pointer;';btn.onclick=function(){w.remove();};w.appendChild(btn);document.body.appendChild(w);setTimeout(function(){ta.focus();ta.select();if(!ok){try{document.execCommand('copy');}catch(e){}}},100);if(ok)setTimeout(function(){w.remove();},2500);}if(navigator.clipboard%26%26navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(function(){done(true);}).catch(function(){done(false);});}else{done(false);}})();\" onclick=\"event.preventDefault(); this.dispatchEvent(new CustomEvent('bmclickhint',{bubbles:true}));\" draggable=\"true\">🔖 PTCG 匯入</a>`}\n              </li>\n",
   "              <li>把下面這個藍色按鈕<strong>用滑鼠拖曳到書籤列</strong>放開</li>\n              <li class=\"bm-drag-wrapper\">\n                <!-- eslint-disable-next-line svelte/no-at-html-tags -->\n                {@html `<a class=\"bm-drag-btn\" href=\"javascript:(function(){const cs=document.querySelectorAll('%23decklistZoneCardContainer > .card');if(!cs.length){alert('找不到牌組，請在官方牌組構築頁執行');return;}const lines=[];cs.forEach(c=>{const n=c.dataset.cardName||'';const id=c.dataset.cardId||'';const k=c.children[1]%3F.innerText%3F.trim()||'1';lines.push(k+' '+n+(id%3F' %23'+id:''));});const text=lines.join('\\\\n');function done(ok){const w=document.createElement('div');w.style.cssText='position:fixed;top:20px;left:20px;right:20px;z-index:99999;background:%23fff;border:3px solid '+(ok%3F'%23228a3a':'%232a5aa0')+';padding:15px;box-shadow:0 8px 24px rgba(0,0,0,.3);font-family:system-ui;';w.innerHTML='<div style=%22font-weight:bold;margin-bottom:8px;color:'+(ok%3F'%23228a3a':'%232a5aa0')+';%22>'+(ok%3F'✅ 已自動複製 ':'⚠ 自動複製失敗，請手動 Ctrl%2BC — 共 ')+cs.length+' 種卡</div>';const ta=document.createElement('textarea');ta.value=text;ta.rows=Math.min(20,lines.length%2B1);ta.style.cssText='width:100%25;font-family:monospace;font-size:13px;padding:8px;border:1px solid %23aaa;box-sizing:border-box;';w.appendChild(ta);const btn=document.createElement('button');btn.innerText='關閉';btn.style.cssText='margin-top:8px;padding:6px 14px;cursor:pointer;';btn.onclick=function(){w.remove();};w.appendChild(btn);document.body.appendChild(w);setTimeout(function(){ta.focus();ta.select();if(!ok){try{document.execCommand('copy');}catch(e){}}},100);if(ok)setTimeout(function(){w.remove();},2500);}if(navigator.clipboard%26%26navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(function(){done(true);}).catch(function(){done(false);});}else{done(false);}})();\" onclick=\"event.preventDefault(); alert('請將此按鈕用滑鼠拖到瀏覽器書籤列，不是點擊');\" draggable=\"true\">🔖 PTCG 匯入</a>`}\n              </li>\n"
  ]
 ],
 "src/routes/game/+page.svelte": [
  [
   "  /* ⭐v6.715 大廳（不在牌桌畫面）選了淺色主題時，頁內確認視窗跟著網站淺色色票（牌桌畫面一律跟版面，見 v6714-battle-tokens）。\n     ⭐v6.717 起頁內確認視窗（dialog.bd）在非牌桌畫面一律跟網站主題（見 BattleDialog.svelte），深淺色都是 --ui-*。 */\n  :global(html[data-ui-themed][data-theme='light']:not([data-battle-view])){\n",
   "  /* ⭐v6.715 大廳（不在牌桌畫面）選了淺色主題時，頁內確認視窗跟著網站淺色色票（牌桌畫面一律跟版面，見 v6714-battle-tokens）。\n     深色主題的大廳本來就是墨綠 ⇒ 沿用預設的墨綠色票。 */\n  :global(html[data-ui-themed][data-theme='light']:not([data-battle-view])){\n"
  ]
 ],
 "src/routes/game/BattleDialog.svelte": [
  [
   "  //   外觀：與 v6.714 的決定型視窗同一套（色票 --bt-*，跟著牌桌版面；S 480 寬；次要在左、主要在右）。\n  import { onMount } from 'svelte';\n  import { battleDialogCurrent, settleBattleDialog, registerBattleDialogView } from '$lib/game/battle-dialog';\n  // ⭐v6.717 登記「有畫面可以顯示」；沒有任何一份掛著時，佇列會退回原生視窗（不會永遠等不到答案）\n  onMount(() => registerBattleDialogView());\n\n  // 原生 modal：背景不可操作；showModal 預設焦點落在第一顆按鈕（confirm＝「取消」⇒ 誤按 Enter 不會執行危險動作）\n  function openDialog(dialog: HTMLDialogElement) {\n    // ⭐v6.717 舊瀏覽器（iOS Safari 15.3 以前）沒有 showModal ⇒ 用 open 屬性顯示（少了背景遮罩，但按得到）\n    if (!dialog.open) { if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', ''); }\n    return { destroy: () => { if (dialog.open) dialog.close(); } };\n  }\n  const cur = $derived($battleDialogCurrent);\n  // ⭐v6.717 prompt 的輸入內容：換到新的一則時重設成它的預設值\n  let promptValue = $state('');\n  $effect(() => { promptValue = cur?.kind === 'prompt' ? cur.defaultValue : ''; });\n</script>\n",
   "  //   外觀：與 v6.714 的決定型視窗同一套（色票 --bt-*，跟著牌桌版面；S 480 寬；次要在左、主要在右）。\n  import { battleDialogCurrent, settleBattleDialog } from '$lib/game/battle-dialog';\n\n  // 原生 modal：背景不可操作；showModal 預設焦點落在第一顆按鈕（confirm＝「取消」⇒ 誤按 Enter 不會執行危險動作）\n  function openDialog(dialog: HTMLDialogElement) {\n    if (!dialog.open) dialog.showModal();\n    return { destroy: () => { if (dialog.open) dialog.close(); } };\n  }\n  const cur = $derived($battleDialogCurrent);\n</script>\n"
  ],
  [
   "    <p id=\"bd-msg\" class=\"msg\">{cur.message}</p>\n    {#if cur.kind === 'prompt'}\n      <!-- ⭐v6.717 取代 window.prompt：Enter＝確定 -->\n      <input class=\"inp\" type=\"text\" bind:value={promptValue} placeholder={cur.placeholder} aria-label={cur.title}\n        onkeydown={(e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); settleBattleDialog(cur.id, true, promptValue); } }} />\n    {/if}\n    <div class=\"actions\">\n      {#if cur.kind === 'confirm' || cur.kind === 'prompt'}\n        <button type=\"button\" class=\"sec\" onclick={() => settleBattleDialog(cur.id, false)}>{cur.cancelText}</button>\n        <button type=\"button\" class=\"pri\" class:danger={cur.danger} onclick={() => settleBattleDialog(cur.id, true, promptValue)}>{cur.okText}</button>\n      {:else}\n",
   "    <p id=\"bd-msg\" class=\"msg\">{cur.message}</p>\n    <div class=\"actions\">\n      {#if cur.kind === 'confirm'}\n        <button type=\"button\" class=\"sec\" onclick={() => settleBattleDialog(cur.id, false)}>{cur.cancelText}</button>\n        <button type=\"button\" class=\"pri\" class:danger={cur.danger} onclick={() => settleBattleDialog(cur.id, true)}>{cur.okText}</button>\n      {:else}\n"
  ],
  [
   "<style>\n  /* 色票 --bt-*（唯一來源在 game/+page.svelte 的 v6714-battle-tokens）。\n     ⭐v6.717 全站共用：其他頁沒有載入對戰頁色票時，改用網站主題色票 --ui-*（淺色／深色跟著網站）；兩者都沒有才用墨綠。 */\n  dialog {\n",
   "<style>\n  /* 色票 --bt-*（唯一來源在 game/+page.svelte 的 v6714-battle-tokens）；後備值＝墨綠版面 */\n  dialog {\n"
  ],
  [
   "    padding: 20px 22px;\n    border: var(--bt-border-w, 1px) solid var(--bt-border, var(--ui-border, #4a8a4a));\n    border-radius: var(--bt-radius, 12px);\n    color: var(--bt-text, var(--ui-text, #f0f0f0));\n    background: var(--bt-surface, var(--ui-bg-elev, #1a2a1a));\n    box-shadow: var(--bt-shadow, var(--ui-shadow, 0 8px 32px rgba(0,0,0,.6)));\n    overflow: auto;\n",
   "    padding: 20px 22px;\n    border: var(--bt-border-w, 1px) solid var(--bt-border, #4a8a4a);\n    border-radius: var(--bt-radius, 12px);\n    color: var(--bt-text, #f0f0f0);\n    background: var(--bt-surface, #1a2a1a);\n    box-shadow: var(--bt-shadow, 0 8px 32px rgba(0,0,0,.6));\n    overflow: auto;\n"
  ],
  [
   "  dialog::backdrop { background: rgb(0 0 0 / 65%); }\n  /* ⭐v6.717 不在牌桌畫面（大廳、牌組頁、首頁…）⇒ 一律跟網站主題：對戰頁的 --bt-* 掛在 html 上，進過對戰頁後會殘留（審查 P3） */\n  :global(html:not([data-battle-view])) dialog.bd {\n    --bt-surface: var(--ui-bg-elev, #1a2a1a); --bt-surface-2: var(--ui-bg-sunken, #223a22); --bt-border: var(--ui-border, #4a8a4a); --bt-border-w: 1px;\n    --bt-text: var(--ui-text, #f0f0f0); --bt-title: var(--ui-text, #fff); --bt-muted: var(--ui-text-muted, #aebfae);\n    --bt-primary: var(--ui-accent, #2a7a2a); --bt-primary-hover: var(--ui-accent, #3a9a3a); --bt-primary-border: var(--ui-accent, #2a7a2a); --bt-primary-text: var(--ui-accent-contrast, #fff);\n    --bt-secondary: var(--ui-bg, #2a3a5a); --bt-secondary-hover: var(--ui-bg-sunken, #34487a); --bt-secondary-border: var(--ui-border, #4a5a8a); --bt-secondary-text: var(--ui-text, #ccddff);\n    --bt-danger: var(--ui-danger, #c62828); --bt-danger-hover: var(--ui-danger, #dc3a3a); --bt-focus: var(--ui-accent, #9fe09f);\n    --bt-radius: 12px; --bt-btn-radius: 8px; --bt-shadow: var(--ui-shadow, 0 8px 32px rgba(0,0,0,.6));\n  }\n  h2 { margin: 0 0 10px; font-size: 18px; color: var(--bt-title, var(--ui-text, #fff)); }\n  /* 訊息可能有換行（\\n）與條列 ⇒ 保留換行 */\n  .msg { margin: 0 0 18px; white-space: pre-line; overflow-wrap: anywhere; line-height: 1.55; color: var(--bt-text, var(--ui-text, #f0f0f0)); }\n  .actions { display: flex; flex-wrap: wrap; gap: 10px; }\n  .inp { box-sizing: border-box; width: 100%; margin: 0 0 16px; padding: 10px 12px; font: inherit; font-size: 16px; color: var(--bt-text, var(--ui-text, #f0f0f0));\n    background: var(--bt-surface-2, var(--ui-bg-sunken, #223a22)); border: 1px solid var(--bt-border, var(--ui-border, #4a8a4a)); border-radius: 8px; }\n  .inp:focus-visible { outline: 2px solid var(--bt-focus, var(--ui-accent, #9fe09f)); outline-offset: 1px; }\n  button {\n",
   "  dialog::backdrop { background: rgb(0 0 0 / 65%); }\n  h2 { margin: 0 0 10px; font-size: 18px; color: var(--bt-title, #fff); }\n  /* 訊息可能有換行（\\n）與條列 ⇒ 保留換行 */\n  .msg { margin: 0 0 18px; white-space: pre-line; overflow-wrap: anywhere; line-height: 1.55; color: var(--bt-text, #f0f0f0); }\n  .actions { display: flex; flex-wrap: wrap; gap: 10px; }\n  button {\n"
  ],
  [
   "    padding: 6px 10px;\n    border: 1px solid var(--bt-secondary-border, var(--ui-border, #4a5a8a));\n    border-radius: var(--bt-btn-radius, 6px);\n    color: var(--bt-secondary-text, var(--ui-text, #ccddff));\n    background: var(--bt-secondary, var(--ui-bg, #2a3a5a));\n    font: inherit;\n",
   "    padding: 6px 10px;\n    border: 1px solid var(--bt-secondary-border, #4a5a8a);\n    border-radius: var(--bt-btn-radius, 6px);\n    color: var(--bt-secondary-text, #ccddff);\n    background: var(--bt-secondary, #2a3a5a);\n    font: inherit;\n"
  ],
  [
   "  }\n  button:hover { background: var(--bt-secondary-hover, var(--ui-bg-sunken, #34487a)); }\n  .pri { color: var(--bt-primary-text, var(--ui-accent-contrast, #fff)); background: var(--bt-primary, var(--ui-accent, #2a7a2a)); border-color: var(--bt-primary-border, var(--ui-accent, #2a7a2a)); }\n  .pri:hover { background: var(--bt-primary-hover, var(--ui-accent, #3a9a3a)); }\n  .pri.danger { color: var(--bt-danger-text, #fff); background: var(--bt-danger, var(--ui-danger, #c62828)); border-color: var(--bt-danger, var(--ui-danger, #c62828)); }\n  .pri.danger:hover { background: var(--bt-danger-hover, var(--ui-danger, #dc3a3a)); }\n  button:focus-visible { outline: 2px solid var(--bt-focus, var(--ui-accent, #9fe09f)); outline-offset: 2px; }\n</style>\n",
   "  }\n  button:hover { background: var(--bt-secondary-hover, #34487a); }\n  .pri { color: var(--bt-primary-text, #fff); background: var(--bt-primary, #2a7a2a); border-color: var(--bt-primary-border, #2a7a2a); }\n  .pri:hover { background: var(--bt-primary-hover, #3a9a3a); }\n  .pri.danger { color: var(--bt-danger-text, #fff); background: var(--bt-danger, #c62828); border-color: var(--bt-danger, #c62828); }\n  .pri.danger:hover { background: var(--bt-danger-hover, #dc3a3a); }\n  button:focus-visible { outline: 2px solid var(--bt-focus, #9fe09f); outline-offset: 2px; }\n</style>\n"
  ]
 ],
 "static/site-version.txt": [
  [
   "6.717\n",
   "6.716\n"
  ]
 ]
};

export function revertV6717IfPresent(path, source) {
  let text = revertV6718IfPresent(path, normEol(String(source)));   // ⭐v6.718 由新到舊：先還原 v6.718
  const pairs = V6717_PAIRS[path];
  // 用 every：只有整份都是本版的文字才還原（避免舊鏈重呼叫時誤判）
  if (!pairs || !pairs.every(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6717 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
