<script lang="ts">
  /**
   * ⭐v6.784 後台「動畫檢查」（站長 2027-01-01）：小秘書上傳後，站長在這裡看每一隻畫得對不對、按「通過」或「要重畫」。
   *   ・素材與目錄直接讀 GitHub Pages，不經過主機；檢查結果存 Firestore config/fxReview（只有這一頁會讀寫，玩家端不讀）。
   *   ・⭐v6.790（站長 2027-01-02：按鈕拉到上方、不用滾輪就能按到）：電腦版整個畫面剛好一頁；維護 AI 審過的（素材倉庫 reviewed.json）可以一次通過。
   *   ・只有站長帳號會顯示內容，寫入由 Firestore 規則把關。config/* 是公開可讀的 ⇒ 原因欄不要寫私密內容。
   */
  import { onMount, untrack } from 'svelte';
  import { onAuthStateChanged, type User } from 'firebase/auth';
  import { deleteField, doc, getDoc, setDoc } from 'firebase/firestore';
  import { base } from '$app/paths';
  import { auth, db } from '$lib/firebase';
  import { loadAllSetsSettled } from '$lib/cards/pool';
  import { retryImg } from '$lib/img-retry';
  import { FX_BASE, fxBulkPass, fxRedoText, fxSheetError, fxStatus, parseFxEffects, parseFxIndex, readFxChecked, readFxReviews, type FxAction, type FxEffect, type FxItem, type FxReview, type FxVerdict } from '$lib/battle-fx/manifest';
  import MoveFx from '$lib/battle-fx/MoveFx.svelte';
  import { forgetBrokenFx, fxLayers, fxSheet, moveFxLook, preloadFx } from '$lib/battle-fx/play';
  import { isPokemonExCard } from '$lib/game/selection-filter';
  import type { Card } from '$lib/cards/types';

  let user = $state.raw<User | null>(null), ready = $state(false);
  const isAdmin = $derived(user?.email === 'suenz001@yahoo.com.tw');
  let items = $state.raw<FxItem[]>([]), loading = $state(false), msg = $state(''), saveErr = $state(''), reviewErr = $state('');
  let reviews = $state<Record<string, FxReview>>({}), checked = $state.raw<Record<string, string>>({}), armed = $state.raw<Map<string, string> | null>(null), bulkMsg = $state('');
  let armTimer: ReturnType<typeof setTimeout> | undefined, armAt = 0, reviewSeq = 0, topEl = $state<HTMLElement | null>(null);
  const verOf = (it: FxItem | FxEffect) => `${it.rev}-${it.sig}`, disarm = () => { clearTimeout(armTimer); armed = null; };
  let cardImg = $state.raw(new Map<string, string>()), cards = $state.raw(new Map<string, Card[]>());
  // ⭐v6.788 特效也在這一頁檢查；「試播」直接看對戰裡的完整演出（跟對戰同一支元件）
  let effects = $state.raw<FxEffect[]>([]), player = $state<ReturnType<typeof MoveFx> | null>(null), foe = $state(''), ko = $state(false), tryErr = $state(''), trying = $state(false);
  let q = $state(''), filter = $state<'all' | 'new' | 'ok' | 'pass' | 'redo' | 'bad'>('all'), selKey = $state('');
  let actName = $state('attack'), playing = $state(true), speed = $state(1), frame = $state(0), flip = $state(false), bg = $state<'check' | 'light' | 'dark'>('check');
  let note = $state(''), noteTouched = $state(false), copied = $state(false), saving = $state(false);
  /** 目前這一隻每個動作的圖：全部載入、尺寸都對，才可以按通過 */
  let sheets = $state.raw<Record<string, { img: HTMLImageElement | null; err: string }>>({});
  let canvas = $state<HTMLCanvasElement | null>(null);

  const LABEL = { new: '待看', pass: '通過', redo: '要重畫' } as const;
  const all = $derived<(FxItem | FxEffect)[]>([...items, ...effects]);
  const bulk = $derived(fxBulkPass(all, reviews, checked)), bulkKeys = $derived(new Set(bulk.map((i) => i.key)));
  const shown = $derived(all.filter((it) => (filter === 'all' || (filter === 'bad' ? it.errors.length > 0 : filter === 'ok' ? bulkKeys.has(it.key) : fxStatus(it, reviews) === filter))
    && (!q.trim() || [it.key, it.name, ...('cards' in it ? it.cards : [...it.types, ...it.moves])].some((x) => x.toLowerCase().includes(q.trim().toLowerCase())))));
  const sel = $derived(items.find((it) => it.key === selKey) ?? null);
  const eff = $derived(effects.find((e) => e.key === selKey) ?? null), cur = $derived(sel ?? eff);
  /** 試播的招式：寶可夢＝牠自己卡面上的；特效＝找得到素材、而且會用到這個特效的 */
  const tries = $derived((sel ? [sel] : items).flatMap((it) => it.cards.flatMap((c) => { const seen = new Map<string, Card>(); for (const k of cards.get(c) ?? []) for (const a of k.attacks ?? []) if (!seen.has(a.name)) seen.set(a.name, k); return [...seen].map(([move, card]) => ({ it, card, move })); })).filter((x) => !eff || moveFxLook(x.card, x.move, [eff]).effect).slice(0, 12));
  const act = $derived<FxAction | null>(sel?.actions.find((a) => a.name === actName) ?? sel?.actions[0] ?? null);
  const sheet = $derived(act ? sheets[act.name]?.img ?? null : null);
  const sheetErrs = $derived(Object.values(sheets).map((x) => x.err).filter(Boolean));
  const canPass = $derived(!!sel && !sel.errors.length && sel.actions.every((a) => sheets[a.name]?.img && !sheets[a.name].err));
  const lastNote = $derived(cur && fxStatus(cur, reviews) === 'new' ? reviews[cur.key]?.note ?? '' : '');
  const count = $derived({ all: all.length, ok: bulk.length, new: all.filter((i) => fxStatus(i, reviews) === 'new').length, pass: all.filter((i) => fxStatus(i, reviews) === 'pass').length, redo: all.filter((i) => fxStatus(i, reviews) === 'redo').length, bad: all.filter((i) => i.errors.length).length });
  const redo = $derived(fxRedoText(all, reviews));

  onMount(() => onAuthStateChanged(auth, (u) => { user = u; ready = true; }));
  $effect(() => { if (isAdmin) untrack(() => { void load(); void loadReviews(); void loadCards(); }); });

  async function load() {
    loading = true; msg = ''; bulkMsg = ''; disarm(); forgetBrokenFx();
    void fetch(`${FX_BASE}reviewed.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((d) => { checked = readFxChecked(d); }).catch(() => { checked = {}; });   // 讀不到就不顯示一次通過
    try {
      const r = await fetch(`${FX_BASE}index.json?t=${Date.now()}`, { cache: 'no-store' });
      if (r.status === 404) { items = []; msg = '還沒有上傳任何動畫。'; return; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const raw = await r.json(), p = parseFxIndex(raw), was = cur; items = p.items; effects = parseFxEffects(raw); msg = p.error || (p.items.length ? '' : '還沒有上傳任何動畫。');
      if (!cur) pick(items[0] ?? null);
      else if (was && (was.rev !== cur.rev || was.sig !== cur.sig)) { note = noteOf(cur); noteTouched = false; }   // 同一隻換了新版：舊原因不可以留在欄位裡
    } catch (e) { msg = '讀不到動畫目錄：' + String((e as Error)?.message ?? e); } finally { loading = false; }
  }
  async function loadReviews() {
    const seq = ++reviewSeq;   // 慢回來的舊讀取不可以蓋掉新的
    try { const r = readFxReviews((await getDoc(doc(db, 'config', 'fxReview'))).data()); if (seq !== reviewSeq) return; reviews = r; reviewErr = ''; if (cur && !noteTouched) note = noteOf(cur); }
    catch { if (seq === reviewSeq) reviewErr = '讀不到之前的檢查結果，請按「重新讀取」。'; }
  }
  async function loadCards() {
    try { const m = new Map<string, string>(), cs = new Map<string, Card[]>(); for (const c of await loadAllSetsSettled()) if (c.supertype === 'Pokemon' && c.imageUrl) { if (!m.has(c.name)) { m.set(c.name, c.imageUrl); cs.set(c.name, []); } cs.get(c.name)!.push(c); } cardImg = m; cards = cs; } catch { /* 沒有對照卡圖也能檢查動畫 */ }
  }
  const noteOf = (it: FxItem | FxEffect) => (fxStatus(it, reviews) === 'redo' ? reviews[it.key].note : '');   // 舊版的原因不帶進新版
  function pick(it: FxItem | FxEffect | null) { selKey = it?.key ?? ''; actName = 'attack'; frame = 0; playing = true; saveErr = ''; tryErr = ''; note = it ? noteOf(it) : ''; noteTouched = false; }
  function step(d: number) { if (!act) return; playing = false; frame = (frame + d + act.frames) % act.frames; }

  // 換一隻：把它全部動作的圖都載進來並核對尺寸
  $effect(() => {
    const it = sel; sheets = {};
    if (!it) return;
    let off = false; const put = (n: string, img: HTMLImageElement | null, err: string) => { if (!off) sheets = { ...untrack(() => sheets), [n]: { img, err } }; };
    for (const a of it.actions) {
      const im = new Image();
      im.onload = () => { const e = fxSheetError(it, a, im.naturalWidth, im.naturalHeight); put(a.name, im, e && `${a.name}：${e}`); };
      im.onerror = () => put(a.name, null, `${a.name}：圖片讀不到`);
      im.crossOrigin = 'anonymous'; im.src = a.url;
    }
    return () => { off = true; };
  });
  $effect(() => { void act; frame = 0; });
  $effect(() => {
    if (!playing || !act || !sheet) return;
    const n = act.frames, t = setInterval(() => { frame = (frame + 1) % n; }, 1000 / (act.fps * speed));
    return () => clearInterval(t);
  });
  $effect(() => {
    const c = canvas?.getContext('2d'); if (!c || !sel || !act) return;
    c.clearRect(0, 0, sel.w, sel.h); if (!sheet) return;
    c.save(); if (flip) { c.translate(sel.w, 0); c.scale(-1, 1); }
    c.drawImage(sheet, (frame % act.cols) * sel.w, Math.floor(frame / act.cols) * sel.h, sel.w, sel.h, 0, 0, sel.w, sel.h); c.restore();
  });

  async function verdict(v: FxVerdict | null) {
    const it = cur; if (!it || saving || (v === 'pass' && (sel ? !canPass : it.errors.length))) return; saving = true; saveErr = '';
    const row: FxReview | null = v ? { rev: it.rev, sig: it.sig, v, note: v === 'redo' ? note.trim().slice(0, 300) : '', at: Date.now() } : null;
    try {
      await setDoc(doc(db, 'config', 'fxReview'), { items: { [it.key]: row ?? deleteField() } }, { merge: true });
      reviewSeq++; const next = { ...reviews }; if (row) next[it.key] = row; else delete next[it.key]; reviews = next;
      if (v && selKey === it.key) { const i = shown.findIndex((x) => x.key === it.key), n = all.slice(all.indexOf(it) + 1).find((x) => fxStatus(x, next) === 'new') ?? all.find((x) => fxStatus(x, next) === 'new') ?? shown[i + 1]; if (n) pick(n); }
    } catch (e) { saveErr = '沒有存進去：' + String((e as Error)?.message ?? e); } finally { saving = false; }
  }
  /** ⭐v6.790 維護 AI 審過、還沒看的一次通過。按兩下才會存（連點不算），只存第一下看到的那一批；存之前重讀一次檢查結果，別台裝置剛按的「要重畫」不會被蓋掉。 */
  async function passAll() {
    if (saving || loading) return;
    if (!armed) { armed = new Map(bulk.map((it) => [it.key, verOf(it)])); armAt = Date.now(); clearTimeout(armTimer); armTimer = setTimeout(disarm, 6000); return; }
    if (Date.now() - armAt < 500) return;
    const want = armed; disarm(); saving = true; saveErr = ''; bulkMsg = '';
    try {
      await loadReviews(); if (reviewErr) return;
      const typing = noteTouched && note.trim() ? selKey : '';   // 正在寫退件原因的那一隻不可以順手通過
      const at = Date.now(), rows = Object.fromEntries(bulk.filter((it) => want.get(it.key) === verOf(it) && it.key !== typing).map((it) => [it.key, { rev: it.rev, sig: it.sig, v: 'pass' as const, note: '', at }])), n = Object.keys(rows).length; if (!n) return;
      await setDoc(doc(db, 'config', 'fxReview'), { items: rows }, { merge: true });
      reviewSeq++; reviews = { ...reviews, ...rows }; bulkMsg = `已通過 ${n} 項，大約半小時內會在對戰裡播。不喜歡的點開按「要重畫」就會下架。`;
      if (filter === 'ok') filter = 'all'; if (cur && fxStatus(cur, reviews) !== 'new') { const x = all.find((i) => fxStatus(i, reviews) === 'new'); if (x) pick(x); }
      topEl?.focus();
    } catch (e) { saveErr = '沒有存進去：' + String((e as Error)?.message ?? e); } finally { saving = false; }
  }
  /** 等圖載好再播（對戰裡是沒載好就不播，這裡要看得到） */
  async function tryOut(x: { it: FxItem; card: Card; move: string }) {
    if (trying) return; trying = true; tryErr = ''; const key = selKey;
    try {
      const d = items.find((i) => i.key === foe) ?? items.find((i) => i !== x.it) ?? null, fx = eff ? [eff] : effects.filter((e) => !e.errors.length), look = moveFxLook(x.card, x.move, fx);
      preloadFx(x.it, x.card, fx); if (d) preloadFx(d);
      for (let i = 0; i < 100 && !(fxSheet(x.it, 'attack') && (!d || fxSheet(d, 'hurt')) && fxLayers(look.effect).length === (look.effect?.layers.length ?? 0)); i++) await new Promise((r) => setTimeout(r, 100));
      if (key !== selKey) return;   // 等圖的時候換了別隻
      if (!fxSheet(x.it, 'attack')) { tryErr = '圖片讀不到，請按「重新讀取」再試。'; return; }
      if (fxLayers(look.effect).length < (look.effect?.layers.length ?? 0)) tryErr = '有特效圖片讀不到或尺寸不對。';
      await player?.run({ seat: 0, move: x.move, attacker: { cardId: x.card.name, item: x.it }, defender: d ? { cardId: d.cards[0], item: d } : null, hit: true, faint: ko, ...look, dmg: parseInt(String(x.card.attacks?.find((a) => a.name === x.move)?.damage ?? ''), 10) || 100, big: ko, cutin: isPokemonExCard(x.card) }, () => {});
    } finally { trying = false; }
  }
  async function copyRedo() { try { await navigator.clipboard.writeText(redo); copied = true; setTimeout(() => { copied = false; }, 2000); } catch { saveErr = '複製失敗，請手動選取下面的文字。'; } }
</script>

<svelte:head><title>動畫檢查｜PTCG 後台</title><meta name="robots" content="noindex" /></svelte:head>

<main>
  <div class="top" class:fit={isAdmin && all.length > 0}>
  <header><h1 tabindex="-1" bind:this={topEl}>🎬 動畫檢查</h1><a href="https://www.ptcg-tw-sim.com/admin/">回後台</a>{#if isAdmin}<button onclick={() => { void load(); void loadReviews(); }} disabled={loading || saving}>{loading ? '讀取中…' : '重新讀取'}</button>{#if redo}<button onclick={copyRedo}>{copied ? '已複製' : '複製重畫清單'}</button>{/if}{/if}</header>
  {#if !ready}<p>讀取登入狀態…</p>
  {:else if !isAdmin}<p>請先在本站用站長帳號登入，再回到這一頁。</p><p><a href="{base}/decks">前往登入</a></p>
  {:else}
    <div class="bar">
      <input type="search" bind:value={q} placeholder="搜尋名稱或代號" aria-label="搜尋名稱或代號" />
      {#each [['all', '全部'], ['new', '待看'], ['ok', 'AI 審過'], ['pass', '通過'], ['redo', '要重畫'], ['bad', '資料有誤']] as [k, t] (k)}
        <button class:on={filter === k} onclick={() => { filter = k as typeof filter; }}>{t} {count[k as keyof typeof count]}</button>
      {/each}
      {#if bulk.length}<button class="ok" onclick={passAll} disabled={saving || loading || !!reviewErr}>{armed ? `再按一次確定，通過這 ${armed.size} 項` : `✓ AI 審過的一次通過（全部 ${bulk.length} 項）`}</button>{/if}
    </div>
    {#each [reviewErr, saveErr].filter(Boolean) as e (e)}<p class="err" role="alert">{e}</p>{/each}{#if bulkMsg}<p role="status">{bulkMsg}</p>{/if}
    {#if msg}<p role="status">{msg}</p>{/if}
    {#if all.length}
      <div class="cols">
        <ul class="list">
          {#each shown as it (it.key)}
            <li><button class:sel={it.key === selKey} onclick={() => pick(it)}><b>{'cards' in it ? '' : '✨ '}{it.name || it.key}</b><small class="s-{fxStatus(it, reviews)}">{LABEL[fxStatus(it, reviews)]}{bulkKeys.has(it.key) ? '・AI 審過' : ''}{it.errors.length ? '・資料有誤' : ''}</small></button></li>
          {:else}<li>沒有符合的項目</li>{/each}
        </ul>
        {#if cur}
          <section>
            <div class="bar acts"><h2>{cur.name} <small>{cur.key}・rev {cur.rev}</small></h2><button class="ok" onclick={() => verdict('pass')} disabled={saving || (sel ? !canPass : cur.errors.length > 0)}>✓ 通過</button><button class="no" onclick={() => verdict('redo')} disabled={saving}>要重畫</button>{#if fxStatus(cur, reviews) !== 'new'}<button onclick={() => verdict(null)} disabled={saving}>改回待看</button>{/if}
              <label class="why">要重畫的原因<input bind:value={note} oninput={() => { noteTouched = true; }} maxlength="300" /></label></div>{#if lastNote}<p class="names clip">上次要求重畫的原因：{lastNote}</p>{/if}
            {#if cur.errors.length || sheetErrs.length}<ul class="err clip">{#each [...cur.errors, ...sheetErrs] as e, i (i)}<li>⚠ {e}</li>{/each}</ul>{/if}
            {#if tries.length}<div class="bar"><b>試播</b>{#each tries as x, i (i)}<button onclick={() => tryOut(x)} disabled={trying}>▶ {eff ? `${x.card.name}・` : ''}{x.move}</button>{/each}
              <label class="row">對手 <select bind:value={foe}><option value="">自動</option>{#each items as i (i.key)}<option value={i.key}>{i.name}</option>{/each}</select></label><label class="row"><input type="checkbox" bind:checked={ko} /> 打倒</label></div>{/if}{#if tryErr}<p class="err" role="alert">{tryErr}</p>{/if}
            {#if sel}
            <div class="view">
              <figure><canvas class="bg-{bg}" bind:this={canvas} width={sel.w || 1} height={sel.h || 1}></canvas><figcaption>第 {frame + 1}／{act?.frames ?? 0} 幀{act?.hit === frame + 1 ? '（命中）' : ''}</figcaption></figure>
              <figure>{#each sel.cards.filter((c) => cardImg.has(c)).slice(0, 1) as c (c)}<img src={cardImg.get(c)} use:retryImg={cardImg.get(c)} alt={c} />{:else}<div class="noimg">沒有對照卡圖</div>{/each}<figcaption>對照卡圖</figcaption></figure>
            </div>
            <div class="bar">
              {#each sel.actions as a (a.name)}<button class:on={act?.name === a.name} onclick={() => { actName = a.name; }}>{a.name}（{a.frames} 幀）</button>{/each}
              <button onclick={() => step(-1)} aria-label="上一幀">◀</button><button onclick={() => { playing = !playing; }}>{playing ? '暫停' : '播放'}</button><button onclick={() => step(1)} aria-label="下一幀">▶</button>
              {#each [0.25, 0.5, 1] as s (s)}<button class:on={speed === s} onclick={() => { speed = s; }}>{s}×</button>{/each}
              <button class:on={flip} onclick={() => { flip = !flip; }}>左右翻轉</button>
              <button onclick={() => { bg = bg === 'check' ? 'light' : bg === 'light' ? 'dark' : 'check'; }}>換背景</button>
            </div>
            <p class="names">用在：{sel.cards.join('、')}　官方身高：{sel.height ? `${sel.height} m（對戰時自動照身高縮放，這裡是原圖大小）` : '沒有填'}</p>
            {:else if eff}<p class="names">用在：{[...eff.moves, ...eff.types.map((t) => `${t} 屬性全部`)].join('、')}</p>
              <p class="names">{eff.layers.length} 層：{eff.layers.map((l) => `${{ charge: '蓄力', shot: '飛過去', hit: '打中' }[l.at]} ${l.file}`).join('、') || '只改設定'}{eff.style.builtin ? '' : '（不用內建的打擊特效）'}</p>
              <div class="bar">{#each eff.layers as l (l.url)}<img class="layer bg-dark" src={l.url} use:retryImg={l.url} alt={l.file} />{/each}</div>{#if !tries.length}<p class="names">還沒有素材的寶可夢會用到，沒辦法試播。</p>{/if}{/if}
            {#if cur.note}<p class="names">小秘書備註：{cur.note}</p>{/if}
            {#if sel && act && sheet}<details><summary>看全部幀</summary><img class="sheet bg-{bg}" src={act.url} use:retryImg={act.url} alt="{sel.name} {act.name} 全部幀" /></details>{/if}
          </section>
        {/if}
      </div>
    {/if}
  {/if}
  </div>
  {#if isAdmin && redo}<section><h2>給小秘書的重畫清單</h2><pre>{redo}</pre></section>{/if}
</main>
<MoveFx bind:this={player} mySeat={0} imageOf={(n) => cardImg.get(n) ?? ''} />

<style>
  main { position: fixed; inset: 0; z-index: 70; overflow: auto; padding: 10px max(16px, calc(50vw - 750px)); font: 15px/1.5 system-ui, 'Microsoft JhengHei', sans-serif; color: #1a2332; background: #f5f7fa; box-sizing: border-box; }
  header, .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; margin-bottom: 6px; }
  h1 { font-size: 18px; margin: 0 auto 0 0; } h2 { font-size: 17px; margin: 0 0 8px; } p { margin: 4px 0; } .acts h2 { margin: 0; } .acts { background: #f5f7fa; } .why { display: flex; align-items: center; gap: 6px; flex: 1 1 260px; min-width: 0; white-space: nowrap; } .why input { flex: 1 1 0; } h2 small { color: #5a6878; font-weight: 400; }
  button, input { font: inherit; } button { min-height: 38px; padding: 6px 12px; border: 1px solid #c5cdd7; border-radius: 8px; background: #fff; color: inherit; cursor: pointer; }
  button:disabled { opacity: .5; cursor: default; } button.on { background: #2f5fc4; border-color: #2f5fc4; color: #fff; } .ok { background: #1d7a3f; color: #fff; } .no { background: #b3261e; color: #fff; }
  input { min-height: 38px; padding: 6px 10px; border: 1px solid #c5cdd7; border-radius: 8px; flex: 1 1 180px; min-width: 0; box-sizing: border-box; font-size: 16px; }
  .clip { max-height: 6em; overflow-y: auto; } h1:focus { outline: none; }
  .cols { display: grid; grid-template-columns: 250px minmax(0, 1fr); gap: 16px; align-items: start; } .list { list-style: none; margin: 0; padding: 0; max-height: 75vh; overflow-y: auto; }
  .list button { width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 8px; text-align: left; margin-bottom: 4px; } .list .sel { outline: 2px solid #2f5fc4; }
  .list b { overflow-wrap: anywhere; } .list small { flex: none; } .s-pass { color: #1d7a3f; } .s-redo { color: #b3261e; } .s-new { color: #5a6878; }
  .view { display: flex; gap: 12px; align-items: flex-start; margin-bottom: 10px; } figure { margin: 0; flex: 1 1 0; min-width: 0; text-align: center; } canvas, figure img { width: 100%; max-width: 384px; border-radius: 8px; }
  .row { display: inline-flex; align-items: center; gap: 4px; } .row input { min-height: 0; flex: none; } select { font: inherit; min-height: 38px; max-width: 11em; } .layer { max-width: 160px; max-height: 160px; border-radius: 8px; }
  .noimg { padding: 40px 0; color: #5a6878; } .names { overflow-wrap: anywhere; margin: 4px 0; } .err { color: #b3261e; } pre { white-space: pre-wrap; overflow-wrap: anywhere; background: #fff; padding: 10px; border-radius: 8px; }
  .sheet { max-width: 100%; margin-top: 8px; } .bg-light { background: #fff; } .bg-dark { background: #18231c; } .bg-check { background: repeating-conic-gradient(#d9dee5 0 25%, #fff 0 50%) 0 0 / 24px 24px; }
  @media (min-width: 761px) {   /* ⭐v6.790 電腦版：標題、按鈕、圖剛好一個畫面，不用滾輪；左邊清單自己捲 */
    .fit { height: 100%; min-height: 480px; display: flex; flex-direction: column; } .fit .cols { flex: 1 1 0; min-height: 0; align-items: stretch; } .fit .list { max-height: none; min-height: 0; }
    .cols > section { display: flex; flex-direction: column; min-height: 0; overflow-y: auto; } .cols > section > * { flex: none; } .cols > section > .view { flex: 1 1 200px; min-height: 160px; align-items: stretch; }
    .view figure { display: flex; flex-direction: column; align-items: center; min-height: 0; } .view canvas, .view figure img { flex: 1 1 0; min-height: 0; width: auto; max-width: 100%; object-fit: contain; }
  }
  @media (max-width: 760px) { .acts { position: sticky; top: 0; z-index: 2; padding: 4px 0; } .cols { grid-template-columns: minmax(0, 1fr); } .list { max-height: min(150px, 25vh); } }
</style>
