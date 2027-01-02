// v6.790 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.789）。
//   歷史守衛的還原鏈由新到舊：revert-v6789 先呼叫本檔，把 v6.790 的改動退回 v6.789。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';

export const V6790_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\nconst CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.790', internal:true, dup:false, summaryHtml:'<b>動畫檢查頁改版：按鈕移到最上面，可以一次通過<\\/b>', bodyHtml:'後台的動畫檢查頁重新排版，電腦上不用捲動就看得到全部按鈕和圖。維護 AI 審過的動畫和特效可以一次全部通過，按兩下才會存。' },\n  { ver:'v6.785', internal:true, dup:false, summaryHtml:'<b>動畫檢查頁改網址：/admin-animations<\\/b>', bodyHtml:'原本的網址在正式站打不開，改成 www.ptcg-tw-sim.com/admin-animations。內容不變。' },\n",
  "pairs": [
   [
    "\nconst CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.790', internal:true, dup:false, summaryHtml:'<b>動畫檢查頁改版：按鈕移到最上面，可以一次通過<\\/b>', bodyHtml:'後台的動畫檢查頁重新排版，電腦上不用捲動就看得到全部按鈕和圖。維護 AI 審過的動畫和特效可以一次全部通過，按兩下才會存。' },\n  { ver:'v6.785', internal:true, dup:false, summaryHtml:'<b>動畫檢查頁改網址：/admin-animations<\\/b>', bodyHtml:'原本的網址在正式站打不開，改成 www.ptcg-tw-sim.com/admin-animations。內容不變。' },\n",
    "\nconst CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.785', internal:true, dup:false, summaryHtml:'<b>動畫檢查頁改網址：/admin-animations<\\/b>', bodyHtml:'原本的網址在正式站打不開，改成 www.ptcg-tw-sim.com/admin-animations。內容不變。' },\n"
   ],
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.790';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.789';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "src/lib/battle-fx/manifest.ts": {
  "marker": "\n}\n/** ⭐v6.790 維護 AI 審過的清單（素材倉庫 reviewed.json）：{ v:1, ok:{ 代號:'rev-指紋' } }，特效代號前面有 fx_。圖一換就對不上，要重新審。 */\nexport function readFxChecked(raw: unknown): Record<string, string> {\n  const d = raw as { v?: unknown; ok?: unknown } | null, ok = d?.v === 1 && d.ok && typeof d.ok === 'object' ? (d.ok as Record<string, unknown>) : {};\n  return Object.fromEntries(Object.entries(ok).filter((e): e is [string, string] => typeof e[1] === 'string'));\n}\n/** 可以「一次通過」的：還沒看過、資料沒錯、維護 AI 審的就是這一版（站長按過要重畫的不算） */\nexport const fxBulkPass = <T extends Pick<FxItem, 'key' | 'rev' | 'sig' | 'errors'>>(all: readonly T[], reviews: Record<string, FxReview>, checked: Record<string, string>): T[] =>\n  all.filter((it) => !it.errors.length && !!it.sig && Object.hasOwn(checked, it.key) && checked[it.key] === `${it.rev}-${it.sig}` && fxStatus(it, reviews) === 'new');\n/** 複製給小秘書的重畫清單 */\n",
  "pairs": [
   [
    "\n}\n/** ⭐v6.790 維護 AI 審過的清單（素材倉庫 reviewed.json）：{ v:1, ok:{ 代號:'rev-指紋' } }，特效代號前面有 fx_。圖一換就對不上，要重新審。 */\nexport function readFxChecked(raw: unknown): Record<string, string> {\n  const d = raw as { v?: unknown; ok?: unknown } | null, ok = d?.v === 1 && d.ok && typeof d.ok === 'object' ? (d.ok as Record<string, unknown>) : {};\n  return Object.fromEntries(Object.entries(ok).filter((e): e is [string, string] => typeof e[1] === 'string'));\n}\n/** 可以「一次通過」的：還沒看過、資料沒錯、維護 AI 審的就是這一版（站長按過要重畫的不算） */\nexport const fxBulkPass = <T extends Pick<FxItem, 'key' | 'rev' | 'sig' | 'errors'>>(all: readonly T[], reviews: Record<string, FxReview>, checked: Record<string, string>): T[] =>\n  all.filter((it) => !it.errors.length && !!it.sig && Object.hasOwn(checked, it.key) && checked[it.key] === `${it.rev}-${it.sig}` && fxStatus(it, reviews) === 'new');\n/** 複製給小秘書的重畫清單 */\n",
    "\n}\n/** 複製給小秘書的重畫清單 */\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.790';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.790';\n",
    "\n */\nexport const VERSION = '6.789';\n"
   ]
  ]
 },
 "src/routes/[page=animations]/+page.svelte": {
  "marker": "\n   *   ・素材與目錄直接讀 GitHub Pages，不經過主機；檢查結果存 Firestore config/fxReview（只有這一頁會讀寫，玩家端不讀）。\n   *   ・⭐v6.790（站長 2027-01-02：按鈕拉到上方、不用滾輪就能按到）：電腦版整個畫面剛好一頁；維護 AI 審過的（素材倉庫 reviewed.json）可以一次通過。\n   *   ・只有站長帳號會顯示內容，寫入由 Firestore 規則把關。config/* 是公開可讀的 ⇒ 原因欄不要寫私密內容。\n",
  "pairs": [
   [
    "\n   *   ・素材與目錄直接讀 GitHub Pages，不經過主機；檢查結果存 Firestore config/fxReview（只有這一頁會讀寫，玩家端不讀）。\n   *   ・⭐v6.790（站長 2027-01-02：按鈕拉到上方、不用滾輪就能按到）：電腦版整個畫面剛好一頁；維護 AI 審過的（素材倉庫 reviewed.json）可以一次通過。\n   *   ・只有站長帳號會顯示內容，寫入由 Firestore 規則把關。config/* 是公開可讀的 ⇒ 原因欄不要寫私密內容。\n",
    "\n   *   ・素材與目錄直接讀 GitHub Pages，不經過主機；檢查結果存 Firestore config/fxReview（只有這一頁會讀寫，玩家端不讀）。\n   *   ・只有站長帳號會顯示內容，寫入由 Firestore 規則把關。config/* 是公開可讀的 ⇒ 原因欄不要寫私密內容。\n"
   ],
   [
    "\n  import { retryImg } from '$lib/img-retry';\n  import { FX_BASE, fxBulkPass, fxRedoText, fxSheetError, fxStatus, parseFxEffects, parseFxIndex, readFxChecked, readFxReviews, type FxAction, type FxEffect, type FxItem, type FxReview, type FxVerdict } from '$lib/battle-fx/manifest';\n  import MoveFx from '$lib/battle-fx/MoveFx.svelte';\n",
    "\n  import { retryImg } from '$lib/img-retry';\n  import { FX_BASE, fxRedoText, fxSheetError, fxStatus, parseFxEffects, parseFxIndex, readFxReviews, type FxAction, type FxEffect, type FxItem, type FxReview, type FxVerdict } from '$lib/battle-fx/manifest';\n  import MoveFx from '$lib/battle-fx/MoveFx.svelte';\n"
   ],
   [
    "\n  let items = $state.raw<FxItem[]>([]), loading = $state(false), msg = $state(''), saveErr = $state(''), reviewErr = $state('');\n  let reviews = $state<Record<string, FxReview>>({}), checked = $state.raw<Record<string, string>>({}), armed = $state.raw<Map<string, string> | null>(null), bulkMsg = $state('');\n  let armTimer: ReturnType<typeof setTimeout> | undefined, armAt = 0, reviewSeq = 0, topEl = $state<HTMLElement | null>(null);\n  const verOf = (it: FxItem | FxEffect) => `${it.rev}-${it.sig}`, disarm = () => { clearTimeout(armTimer); armed = null; };\n  let cardImg = $state.raw(new Map<string, string>()), cards = $state.raw(new Map<string, Card[]>());\n",
    "\n  let items = $state.raw<FxItem[]>([]), loading = $state(false), msg = $state(''), saveErr = $state(''), reviewErr = $state('');\n  let reviews = $state<Record<string, FxReview>>({});\n  let cardImg = $state.raw(new Map<string, string>()), cards = $state.raw(new Map<string, Card[]>());\n"
   ],
   [
    "\n  let effects = $state.raw<FxEffect[]>([]), player = $state<ReturnType<typeof MoveFx> | null>(null), foe = $state(''), ko = $state(false), tryErr = $state(''), trying = $state(false);\n  let q = $state(''), filter = $state<'all' | 'new' | 'ok' | 'pass' | 'redo' | 'bad'>('all'), selKey = $state('');\n  let actName = $state('attack'), playing = $state(true), speed = $state(1), frame = $state(0), flip = $state(false), bg = $state<'check' | 'light' | 'dark'>('check');\n",
    "\n  let effects = $state.raw<FxEffect[]>([]), player = $state<ReturnType<typeof MoveFx> | null>(null), foe = $state(''), ko = $state(false), tryErr = $state(''), trying = $state(false);\n  let q = $state(''), filter = $state<'all' | 'new' | 'pass' | 'redo' | 'bad'>('all'), selKey = $state('');\n  let actName = $state('attack'), playing = $state(true), speed = $state(1), frame = $state(0), flip = $state(false), bg = $state<'check' | 'light' | 'dark'>('check');\n"
   ],
   [
    "\n  const all = $derived<(FxItem | FxEffect)[]>([...items, ...effects]);\n  const bulk = $derived(fxBulkPass(all, reviews, checked)), bulkKeys = $derived(new Set(bulk.map((i) => i.key)));\n  const shown = $derived(all.filter((it) => (filter === 'all' || (filter === 'bad' ? it.errors.length > 0 : filter === 'ok' ? bulkKeys.has(it.key) : fxStatus(it, reviews) === filter))\n    && (!q.trim() || [it.key, it.name, ...('cards' in it ? it.cards : [...it.types, ...it.moves])].some((x) => x.toLowerCase().includes(q.trim().toLowerCase())))));\n",
    "\n  const all = $derived<(FxItem | FxEffect)[]>([...items, ...effects]);\n  const shown = $derived(all.filter((it) => (filter === 'all' || (filter === 'bad' ? it.errors.length > 0 : fxStatus(it, reviews) === filter))\n    && (!q.trim() || [it.key, it.name, ...('cards' in it ? it.cards : [...it.types, ...it.moves])].some((x) => x.toLowerCase().includes(q.trim().toLowerCase())))));\n"
   ],
   [
    "\n  const lastNote = $derived(cur && fxStatus(cur, reviews) === 'new' ? reviews[cur.key]?.note ?? '' : '');\n  const count = $derived({ all: all.length, ok: bulk.length, new: all.filter((i) => fxStatus(i, reviews) === 'new').length, pass: all.filter((i) => fxStatus(i, reviews) === 'pass').length, redo: all.filter((i) => fxStatus(i, reviews) === 'redo').length, bad: all.filter((i) => i.errors.length).length });\n  const redo = $derived(fxRedoText(all, reviews));\n",
    "\n  const lastNote = $derived(cur && fxStatus(cur, reviews) === 'new' ? reviews[cur.key]?.note ?? '' : '');\n  const count = $derived({ all: all.length, new: all.filter((i) => fxStatus(i, reviews) === 'new').length, pass: all.filter((i) => fxStatus(i, reviews) === 'pass').length, redo: all.filter((i) => fxStatus(i, reviews) === 'redo').length, bad: all.filter((i) => i.errors.length).length });\n  const redo = $derived(fxRedoText(all, reviews));\n"
   ],
   [
    "\n  async function load() {\n    loading = true; msg = ''; bulkMsg = ''; disarm(); forgetBrokenFx();\n    void fetch(`${FX_BASE}reviewed.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((d) => { checked = readFxChecked(d); }).catch(() => { checked = {}; });   // 讀不到就不顯示一次通過\n    try {\n",
    "\n  async function load() {\n    loading = true; msg = ''; forgetBrokenFx();\n    try {\n"
   ],
   [
    "\n  async function loadReviews() {\n    const seq = ++reviewSeq;   // 慢回來的舊讀取不可以蓋掉新的\n    try { const r = readFxReviews((await getDoc(doc(db, 'config', 'fxReview'))).data()); if (seq !== reviewSeq) return; reviews = r; reviewErr = ''; if (cur && !noteTouched) note = noteOf(cur); }\n    catch { if (seq === reviewSeq) reviewErr = '讀不到之前的檢查結果，請按「重新讀取」。'; }\n  }\n",
    "\n  async function loadReviews() {\n    try { reviews = readFxReviews((await getDoc(doc(db, 'config', 'fxReview'))).data()); reviewErr = ''; if (cur && !noteTouched) note = noteOf(cur); }\n    catch { reviewErr = '讀不到之前的檢查結果，請按「重新讀取」。'; }\n  }\n"
   ],
   [
    "\n      await setDoc(doc(db, 'config', 'fxReview'), { items: { [it.key]: row ?? deleteField() } }, { merge: true });\n      reviewSeq++; const next = { ...reviews }; if (row) next[it.key] = row; else delete next[it.key]; reviews = next;\n      if (v && selKey === it.key) { const i = shown.findIndex((x) => x.key === it.key), n = all.slice(all.indexOf(it) + 1).find((x) => fxStatus(x, next) === 'new') ?? all.find((x) => fxStatus(x, next) === 'new') ?? shown[i + 1]; if (n) pick(n); }\n    } catch (e) { saveErr = '沒有存進去：' + String((e as Error)?.message ?? e); } finally { saving = false; }\n  }\n  /** ⭐v6.790 維護 AI 審過、還沒看的一次通過。按兩下才會存（連點不算），只存第一下看到的那一批；存之前重讀一次檢查結果，別台裝置剛按的「要重畫」不會被蓋掉。 */\n  async function passAll() {\n    if (saving || loading) return;\n    if (!armed) { armed = new Map(bulk.map((it) => [it.key, verOf(it)])); armAt = Date.now(); clearTimeout(armTimer); armTimer = setTimeout(disarm, 6000); return; }\n    if (Date.now() - armAt < 500) return;\n    const want = armed; disarm(); saving = true; saveErr = ''; bulkMsg = '';\n    try {\n      await loadReviews(); if (reviewErr) return;\n      const typing = noteTouched && note.trim() ? selKey : '';   // 正在寫退件原因的那一隻不可以順手通過\n      const at = Date.now(), rows = Object.fromEntries(bulk.filter((it) => want.get(it.key) === verOf(it) && it.key !== typing).map((it) => [it.key, { rev: it.rev, sig: it.sig, v: 'pass' as const, note: '', at }])), n = Object.keys(rows).length; if (!n) return;\n      await setDoc(doc(db, 'config', 'fxReview'), { items: rows }, { merge: true });\n      reviewSeq++; reviews = { ...reviews, ...rows }; bulkMsg = `已通過 ${n} 項，大約半小時內會在對戰裡播。不喜歡的點開按「要重畫」就會下架。`;\n      if (filter === 'ok') filter = 'all'; if (cur && fxStatus(cur, reviews) !== 'new') { const x = all.find((i) => fxStatus(i, reviews) === 'new'); if (x) pick(x); }\n      topEl?.focus();\n    } catch (e) { saveErr = '沒有存進去：' + String((e as Error)?.message ?? e); } finally { saving = false; }\n",
    "\n      await setDoc(doc(db, 'config', 'fxReview'), { items: { [it.key]: row ?? deleteField() } }, { merge: true });\n      const next = { ...reviews }; if (row) next[it.key] = row; else delete next[it.key]; reviews = next;\n      if (v && selKey === it.key) { const i = shown.findIndex((x) => x.key === it.key), n = all.slice(all.indexOf(it) + 1).find((x) => fxStatus(x, next) === 'new') ?? all.find((x) => fxStatus(x, next) === 'new') ?? shown[i + 1]; if (n) pick(n); }\n    } catch (e) { saveErr = '沒有存進去：' + String((e as Error)?.message ?? e); } finally { saving = false; }\n"
   ],
   [
    "\n<main>\n  <div class=\"top\" class:fit={isAdmin && all.length > 0}>\n  <header><h1 tabindex=\"-1\" bind:this={topEl}>🎬 動畫檢查</h1><a href=\"https://www.ptcg-tw-sim.com/admin/\">回後台</a>{#if isAdmin}<button onclick={() => { void load(); void loadReviews(); }} disabled={loading || saving}>{loading ? '讀取中…' : '重新讀取'}</button>{#if redo}<button onclick={copyRedo}>{copied ? '已複製' : '複製重畫清單'}</button>{/if}{/if}</header>\n  {#if !ready}<p>讀取登入狀態…</p>\n",
    "\n<main>\n  <header><h1>🎬 動畫檢查</h1><a href=\"https://www.ptcg-tw-sim.com/admin/\">回後台</a>{#if isAdmin}<button onclick={() => { void load(); void loadReviews(); }} disabled={loading}>{loading ? '讀取中…' : '重新讀取'}</button>{/if}</header>\n  {#if !ready}<p>讀取登入狀態…</p>\n"
   ],
   [
    "\n      <input type=\"search\" bind:value={q} placeholder=\"搜尋名稱或代號\" aria-label=\"搜尋名稱或代號\" />\n      {#each [['all', '全部'], ['new', '待看'], ['ok', 'AI 審過'], ['pass', '通過'], ['redo', '要重畫'], ['bad', '資料有誤']] as [k, t] (k)}\n        <button class:on={filter === k} onclick={() => { filter = k as typeof filter; }}>{t} {count[k as keyof typeof count]}</button>\n      {/each}\n      {#if bulk.length}<button class=\"ok\" onclick={passAll} disabled={saving || loading || !!reviewErr}>{armed ? `再按一次確定，通過這 ${armed.size} 項` : `✓ AI 審過的一次通過（全部 ${bulk.length} 項）`}</button>{/if}\n    </div>\n    {#each [reviewErr, saveErr].filter(Boolean) as e (e)}<p class=\"err\" role=\"alert\">{e}</p>{/each}{#if bulkMsg}<p role=\"status\">{bulkMsg}</p>{/if}\n    {#if msg}<p role=\"status\">{msg}</p>{/if}\n",
    "\n      <input type=\"search\" bind:value={q} placeholder=\"搜尋名稱或代號\" aria-label=\"搜尋名稱或代號\" />\n      {#each [['all', '全部'], ['new', '待看'], ['pass', '通過'], ['redo', '要重畫'], ['bad', '資料有誤']] as [k, t] (k)}\n        <button class:on={filter === k} onclick={() => { filter = k as typeof filter; }}>{t} {count[k as keyof typeof count]}</button>\n      {/each}\n    </div>\n    {#if msg}<p role=\"status\">{msg}</p>{/if}\n"
   ],
   [
    "\n          {#each shown as it (it.key)}\n            <li><button class:sel={it.key === selKey} onclick={() => pick(it)}><b>{'cards' in it ? '' : '✨ '}{it.name || it.key}</b><small class=\"s-{fxStatus(it, reviews)}\">{LABEL[fxStatus(it, reviews)]}{bulkKeys.has(it.key) ? '・AI 審過' : ''}{it.errors.length ? '・資料有誤' : ''}</small></button></li>\n          {:else}<li>沒有符合的項目</li>{/each}\n",
    "\n          {#each shown as it (it.key)}\n            <li><button class:sel={it.key === selKey} onclick={() => pick(it)}><b>{'cards' in it ? '' : '✨ '}{it.name || it.key}</b><small class=\"s-{fxStatus(it, reviews)}\">{LABEL[fxStatus(it, reviews)]}{it.errors.length ? '・資料有誤' : ''}</small></button></li>\n          {:else}<li>沒有符合的項目</li>{/each}\n"
   ],
   [
    "\n          <section>\n            <div class=\"bar acts\"><h2>{cur.name} <small>{cur.key}・rev {cur.rev}</small></h2><button class=\"ok\" onclick={() => verdict('pass')} disabled={saving || (sel ? !canPass : cur.errors.length > 0)}>✓ 通過</button><button class=\"no\" onclick={() => verdict('redo')} disabled={saving}>要重畫</button>{#if fxStatus(cur, reviews) !== 'new'}<button onclick={() => verdict(null)} disabled={saving}>改回待看</button>{/if}\n              <label class=\"why\">要重畫的原因<input bind:value={note} oninput={() => { noteTouched = true; }} maxlength=\"300\" /></label></div>{#if lastNote}<p class=\"names clip\">上次要求重畫的原因：{lastNote}</p>{/if}\n            {#if cur.errors.length || sheetErrs.length}<ul class=\"err clip\">{#each [...cur.errors, ...sheetErrs] as e, i (i)}<li>⚠ {e}</li>{/each}</ul>{/if}\n            {#if tries.length}<div class=\"bar\"><b>試播</b>{#each tries as x, i (i)}<button onclick={() => tryOut(x)} disabled={trying}>▶ {eff ? `${x.card.name}・` : ''}{x.move}</button>{/each}\n",
    "\n          <section>\n            <h2>{cur.name} <small>{cur.key}・rev {cur.rev}</small></h2>\n            {#if cur.errors.length || sheetErrs.length}<ul class=\"err\">{#each [...cur.errors, ...sheetErrs] as e, i (i)}<li>⚠ {e}</li>{/each}</ul>{/if}\n            {#if tries.length}<div class=\"bar\"><b>試播</b>{#each tries as x, i (i)}<button onclick={() => tryOut(x)} disabled={trying}>▶ {eff ? `${x.card.name}・` : ''}{x.move}</button>{/each}\n"
   ],
   [
    "\n              {#each sel.actions as a (a.name)}<button class:on={act?.name === a.name} onclick={() => { actName = a.name; }}>{a.name}（{a.frames} 幀）</button>{/each}\n              <button onclick={() => step(-1)} aria-label=\"上一幀\">◀</button><button onclick={() => { playing = !playing; }}>{playing ? '暫停' : '播放'}</button><button onclick={() => step(1)} aria-label=\"下一幀\">▶</button>\n",
    "\n              {#each sel.actions as a (a.name)}<button class:on={act?.name === a.name} onclick={() => { actName = a.name; }}>{a.name}（{a.frames} 幀）</button>{/each}\n            </div>\n            <div class=\"bar\">\n              <button onclick={() => step(-1)} aria-label=\"上一幀\">◀</button><button onclick={() => { playing = !playing; }}>{playing ? '暫停' : '播放'}</button><button onclick={() => step(1)} aria-label=\"下一幀\">▶</button>\n"
   ],
   [
    "\n            </div>\n            <p class=\"names\">用在：{sel.cards.join('、')}　官方身高：{sel.height ? `${sel.height} m（對戰時自動照身高縮放，這裡是原圖大小）` : '沒有填'}</p>\n            {:else if eff}<p class=\"names\">用在：{[...eff.moves, ...eff.types.map((t) => `${t} 屬性全部`)].join('、')}</p>\n",
    "\n            </div>\n            <p class=\"names\">用在：{sel.cards.join('、')}</p><p class=\"names\">官方身高：{sel.height ? `${sel.height} m（對戰時自動照身高縮放，這裡是原圖大小）` : '沒有填'}</p>\n            {:else if eff}<p class=\"names\">用在：{[...eff.moves, ...eff.types.map((t) => `${t} 屬性全部`)].join('、')}</p>\n"
   ],
   [
    "\n            {#if cur.note}<p class=\"names\">小秘書備註：{cur.note}</p>{/if}\n            {#if sel && act && sheet}<details><summary>看全部幀</summary><img class=\"sheet bg-{bg}\" src={act.url} use:retryImg={act.url} alt=\"{sel.name} {act.name} 全部幀\" /></details>{/if}\n",
    "\n            {#if cur.note}<p class=\"names\">小秘書備註：{cur.note}</p>{/if}\n            <label>要重畫的原因<textarea bind:value={note} oninput={() => { noteTouched = true; }} rows=\"2\" maxlength=\"300\"></textarea></label>{#if lastNote}<p class=\"names\">上次要求重畫的原因：{lastNote}</p>{/if}\n            <div class=\"bar\"><button class=\"ok\" onclick={() => verdict('pass')} disabled={saving || (sel ? !canPass : cur.errors.length > 0)}>✓ 通過</button><button class=\"no\" onclick={() => verdict('redo')} disabled={saving}>要重畫</button>{#if fxStatus(cur, reviews) !== 'new'}<button onclick={() => verdict(null)} disabled={saving}>改回待看</button>{/if}</div>\n            {#if sel && act && sheet}<details><summary>看全部幀</summary><img class=\"sheet bg-{bg}\" src={act.url} use:retryImg={act.url} alt=\"{sel.name} {act.name} 全部幀\" /></details>{/if}\n"
   ],
   [
    "\n    {/if}\n  {/if}\n  </div>\n  {#if isAdmin && redo}<section><h2>給小秘書的重畫清單</h2><pre>{redo}</pre></section>{/if}\n</main>\n",
    "\n    {/if}\n    {#each [reviewErr, saveErr].filter(Boolean) as e (e)}<p class=\"err\" role=\"alert\">{e}</p>{/each}\n    {#if redo}<section><h2>給小秘書的重畫清單</h2><button onclick={copyRedo}>{copied ? '已複製' : '複製'}</button><pre>{redo}</pre></section>{/if}\n  {/if}\n</main>\n"
   ],
   [
    "\n<style>\n  main { position: fixed; inset: 0; z-index: 70; overflow: auto; padding: 10px max(16px, calc(50vw - 750px)); font: 15px/1.5 system-ui, 'Microsoft JhengHei', sans-serif; color: #1a2332; background: #f5f7fa; box-sizing: border-box; }\n  header, .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; margin-bottom: 6px; }\n  h1 { font-size: 18px; margin: 0 auto 0 0; } h2 { font-size: 17px; margin: 0 0 8px; } p { margin: 4px 0; } .acts h2 { margin: 0; } .acts { background: #f5f7fa; } .why { display: flex; align-items: center; gap: 6px; flex: 1 1 260px; min-width: 0; white-space: nowrap; } .why input { flex: 1 1 0; } h2 small { color: #5a6878; font-weight: 400; }\n  button, input { font: inherit; } button { min-height: 38px; padding: 6px 12px; border: 1px solid #c5cdd7; border-radius: 8px; background: #fff; color: inherit; cursor: pointer; }\n  button:disabled { opacity: .5; cursor: default; } button.on { background: #2f5fc4; border-color: #2f5fc4; color: #fff; } .ok { background: #1d7a3f; color: #fff; } .no { background: #b3261e; color: #fff; }\n  input { min-height: 38px; padding: 6px 10px; border: 1px solid #c5cdd7; border-radius: 8px; flex: 1 1 180px; min-width: 0; box-sizing: border-box; font-size: 16px; }\n  .clip { max-height: 6em; overflow-y: auto; } h1:focus { outline: none; }\n  .cols { display: grid; grid-template-columns: 250px minmax(0, 1fr); gap: 16px; align-items: start; } .list { list-style: none; margin: 0; padding: 0; max-height: 75vh; overflow-y: auto; }\n",
    "\n<style>\n  main { max-width: 1100px; margin: 0 auto; padding: 16px; font: 15px/1.5 system-ui, 'Microsoft JhengHei', sans-serif; color: #1a2332; background: #f5f7fa; min-height: 100vh; box-sizing: border-box; }\n  header, .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 10px; }\n  h1 { font-size: 20px; margin: 0 auto 0 0; } h2 { font-size: 17px; margin: 0 0 8px; } h2 small { color: #5a6878; font-weight: 400; }\n  button, input, textarea { font: inherit; } button { min-height: 38px; padding: 6px 12px; border: 1px solid #c5cdd7; border-radius: 8px; background: #fff; color: inherit; cursor: pointer; }\n  button:disabled { opacity: .5; cursor: default; } button.on { background: #2f5fc4; border-color: #2f5fc4; color: #fff; } .ok { background: #1d7a3f; color: #fff; } .no { background: #b3261e; color: #fff; }\n  input { min-height: 38px; padding: 6px 10px; border: 1px solid #c5cdd7; border-radius: 8px; flex: 1 1 180px; min-width: 0; box-sizing: border-box; font-size: 16px; }\n  textarea { display: block; width: 100%; box-sizing: border-box; border: 1px solid #c5cdd7; border-radius: 8px; padding: 8px; margin: 4px 0 8px; font-size: 16px; }\n  .cols { display: grid; grid-template-columns: 250px minmax(0, 1fr); gap: 16px; align-items: start; } .list { list-style: none; margin: 0; padding: 0; max-height: 75vh; overflow-y: auto; }\n"
   ],
   [
    "\n  .sheet { max-width: 100%; margin-top: 8px; } .bg-light { background: #fff; } .bg-dark { background: #18231c; } .bg-check { background: repeating-conic-gradient(#d9dee5 0 25%, #fff 0 50%) 0 0 / 24px 24px; }\n  @media (min-width: 761px) {   /* ⭐v6.790 電腦版：標題、按鈕、圖剛好一個畫面，不用滾輪；左邊清單自己捲 */\n    .fit { height: 100%; min-height: 480px; display: flex; flex-direction: column; } .fit .cols { flex: 1 1 0; min-height: 0; align-items: stretch; } .fit .list { max-height: none; min-height: 0; }\n    .cols > section { display: flex; flex-direction: column; min-height: 0; overflow-y: auto; } .cols > section > * { flex: none; } .cols > section > .view { flex: 1 1 200px; min-height: 160px; align-items: stretch; }\n    .view figure { display: flex; flex-direction: column; align-items: center; min-height: 0; } .view canvas, .view figure img { flex: 1 1 0; min-height: 0; width: auto; max-width: 100%; object-fit: contain; }\n  }\n  @media (max-width: 760px) { .acts { position: sticky; top: 0; z-index: 2; padding: 4px 0; } .cols { grid-template-columns: minmax(0, 1fr); } .list { max-height: min(150px, 25vh); } }\n</style>\n",
    "\n  .sheet { max-width: 100%; margin-top: 8px; } .bg-light { background: #fff; } .bg-dark { background: #18231c; } .bg-check { background: repeating-conic-gradient(#d9dee5 0 25%, #fff 0 50%) 0 0 / 24px 24px; }\n  @media (max-width: 760px) { .cols { grid-template-columns: minmax(0, 1fr); } .list { max-height: 180px; } }\n</style>\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.790\n",
  "pairs": [
   [
    "6.790\n",
    "6.789\n"
   ]
  ]
 }
};

export function revertV6790IfPresent(path, source) {
  const edit = V6790_EDITS[path];
  let text = normEol(source);
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6790 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
