<script lang="ts">
  /**
   * ⭐v6.784 後台「動畫檢查」（站長 2027-01-01）：小秘書上傳後，站長在這裡看每一隻畫得對不對、按「通過」或「要重畫」。
   *   ・素材與目錄直接讀 GitHub Pages，不經過主機；檢查結果存 Firestore config/fxReview（只有這一頁會讀寫，玩家端不讀）。
   *   ・只有站長帳號會顯示內容，寫入由 Firestore 規則把關。config/* 是公開可讀的 ⇒ 原因欄不要寫私密內容。
   */
  import { onMount, untrack } from 'svelte';
  import { onAuthStateChanged, type User } from 'firebase/auth';
  import { deleteField, doc, getDoc, setDoc } from 'firebase/firestore';
  import { base } from '$app/paths';
  import { auth, db } from '$lib/firebase';
  import { loadAllSetsSettled } from '$lib/cards/pool';
  import { retryImg } from '$lib/img-retry';
  import { FX_BASE, fxRedoText, fxSheetError, fxStatus, parseFxIndex, readFxReviews, type FxAction, type FxItem, type FxReview, type FxVerdict } from '$lib/battle-fx/manifest';

  let user = $state.raw<User | null>(null), ready = $state(false);
  const isAdmin = $derived(user?.email === 'suenz001@yahoo.com.tw');
  let items = $state.raw<FxItem[]>([]), loading = $state(false), msg = $state(''), saveErr = $state(''), reviewErr = $state('');
  let reviews = $state<Record<string, FxReview>>({});
  let cardImg = $state.raw(new Map<string, string>());
  let q = $state(''), filter = $state<'all' | 'new' | 'pass' | 'redo' | 'bad'>('all'), selKey = $state('');
  let actName = $state('attack'), playing = $state(true), speed = $state(1), frame = $state(0), flip = $state(false), bg = $state<'check' | 'light' | 'dark'>('check');
  let note = $state(''), noteTouched = $state(false), copied = $state(false), saving = $state(false);
  /** 目前這一隻每個動作的圖：全部載入、尺寸都對，才可以按通過 */
  let sheets = $state.raw<Record<string, { img: HTMLImageElement | null; err: string }>>({});
  let canvas = $state<HTMLCanvasElement | null>(null);

  const LABEL = { new: '待看', pass: '通過', redo: '要重畫' } as const;
  const shown = $derived(items.filter((it) => (filter === 'all' || (filter === 'bad' ? it.errors.length > 0 : fxStatus(it, reviews) === filter))
    && (!q.trim() || [it.key, it.name, ...it.cards].some((x) => x.toLowerCase().includes(q.trim().toLowerCase())))));
  const sel = $derived(items.find((it) => it.key === selKey) ?? null);
  const act = $derived<FxAction | null>(sel?.actions.find((a) => a.name === actName) ?? sel?.actions[0] ?? null);
  const sheet = $derived(act ? sheets[act.name]?.img ?? null : null);
  const sheetErrs = $derived(Object.values(sheets).map((x) => x.err).filter(Boolean));
  const canPass = $derived(!!sel && !sel.errors.length && sel.actions.every((a) => sheets[a.name]?.img && !sheets[a.name].err));
  const lastNote = $derived(sel && fxStatus(sel, reviews) === 'new' ? reviews[sel.key]?.note ?? '' : '');
  const count = $derived({ all: items.length, new: items.filter((i) => fxStatus(i, reviews) === 'new').length, pass: items.filter((i) => fxStatus(i, reviews) === 'pass').length, redo: items.filter((i) => fxStatus(i, reviews) === 'redo').length, bad: items.filter((i) => i.errors.length).length });
  const redo = $derived(fxRedoText(items, reviews));

  onMount(() => onAuthStateChanged(auth, (u) => { user = u; ready = true; }));
  $effect(() => { if (isAdmin) untrack(() => { void load(); void loadReviews(); void loadCards(); }); });

  async function load() {
    loading = true; msg = '';
    try {
      const r = await fetch(`${FX_BASE}index.json?t=${Date.now()}`, { cache: 'no-store' });
      if (r.status === 404) { items = []; msg = '還沒有上傳任何動畫。'; return; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const p = parseFxIndex(await r.json()), was = sel; items = p.items; msg = p.error || (p.items.length ? '' : '還沒有上傳任何動畫。');
      if (!sel) pick(items[0] ?? null);
      else if (was && (was.rev !== sel.rev || was.sig !== sel.sig)) { note = noteOf(sel); noteTouched = false; }   // 同一隻換了新版：舊原因不可以留在欄位裡
    } catch (e) { msg = '讀不到動畫目錄：' + String((e as Error)?.message ?? e); } finally { loading = false; }
  }
  async function loadReviews() {
    try { reviews = readFxReviews((await getDoc(doc(db, 'config', 'fxReview'))).data()); reviewErr = ''; if (sel && !noteTouched) note = noteOf(sel); }
    catch { reviewErr = '讀不到之前的檢查結果，請按「重新讀取」。'; }
  }
  async function loadCards() {
    try { const m = new Map<string, string>(); for (const c of await loadAllSetsSettled()) if (c.supertype === 'Pokemon' && c.imageUrl && !m.has(c.name)) m.set(c.name, c.imageUrl); cardImg = m; } catch { /* 沒有對照卡圖也能檢查動畫 */ }
  }
  const noteOf = (it: FxItem) => (fxStatus(it, reviews) === 'redo' ? reviews[it.key].note : '');   // 舊版的原因不帶進新版
  function pick(it: FxItem | null) { selKey = it?.key ?? ''; actName = 'attack'; frame = 0; playing = true; saveErr = ''; note = it ? noteOf(it) : ''; noteTouched = false; }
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
    const it = sel; if (!it || saving || (v === 'pass' && !canPass)) return; saving = true; saveErr = '';
    const row: FxReview | null = v ? { rev: it.rev, sig: it.sig, v, note: v === 'redo' ? note.trim().slice(0, 300) : '', at: Date.now() } : null;
    try {
      await setDoc(doc(db, 'config', 'fxReview'), { items: { [it.key]: row ?? deleteField() } }, { merge: true });
      const next = { ...reviews }; if (row) next[it.key] = row; else delete next[it.key]; reviews = next;
      if (v && selKey === it.key) { const i = shown.findIndex((x) => x.key === it.key), n = items.slice(items.indexOf(it) + 1).find((x) => fxStatus(x, next) === 'new') ?? items.find((x) => fxStatus(x, next) === 'new') ?? shown[i + 1]; if (n) pick(n); }
    } catch (e) { saveErr = '沒有存進去：' + String((e as Error)?.message ?? e); } finally { saving = false; }
  }
  async function copyRedo() { try { await navigator.clipboard.writeText(redo); copied = true; setTimeout(() => { copied = false; }, 2000); } catch { saveErr = '複製失敗，請手動選取下面的文字。'; } }
</script>

<svelte:head><title>動畫檢查｜PTCG 後台</title><meta name="robots" content="noindex" /></svelte:head>

<main>
  <header><h1>🎬 動畫檢查</h1><a href="https://www.ptcg-tw-sim.com/admin/">回後台</a>{#if isAdmin}<button onclick={() => { void load(); void loadReviews(); }} disabled={loading}>{loading ? '讀取中…' : '重新讀取'}</button>{/if}</header>
  {#if !ready}<p>讀取登入狀態…</p>
  {:else if !isAdmin}<p>請先在本站用站長帳號登入，再回到這一頁。</p><p><a href="{base}/decks">前往登入</a></p>
  {:else}
    <div class="bar">
      <input type="search" bind:value={q} placeholder="搜尋名稱或代號" aria-label="搜尋名稱或代號" />
      {#each [['all', '全部'], ['new', '待看'], ['pass', '通過'], ['redo', '要重畫'], ['bad', '資料有誤']] as [k, t] (k)}
        <button class:on={filter === k} onclick={() => { filter = k as typeof filter; }}>{t} {count[k as keyof typeof count]}</button>
      {/each}
    </div>
    {#if msg}<p role="status">{msg}</p>{/if}
    {#if items.length}
      <div class="cols">
        <ul class="list">
          {#each shown as it (it.key)}
            <li><button class:sel={it.key === selKey} onclick={() => pick(it)}><b>{it.name || it.key}</b><small class="s-{fxStatus(it, reviews)}">{LABEL[fxStatus(it, reviews)]}{it.errors.length ? '・資料有誤' : ''}</small></button></li>
          {:else}<li>沒有符合的項目</li>{/each}
        </ul>
        {#if sel}
          <section>
            <h2>{sel.name} <small>{sel.key}・rev {sel.rev}</small></h2>
            {#if sel.errors.length || sheetErrs.length}<ul class="err">{#each [...sel.errors, ...sheetErrs] as e, i (i)}<li>⚠ {e}</li>{/each}</ul>{/if}
            <div class="view">
              <figure><canvas class="bg-{bg}" bind:this={canvas} width={sel.w || 1} height={sel.h || 1}></canvas><figcaption>第 {frame + 1}／{act?.frames ?? 0} 幀{act?.hit === frame + 1 ? '（命中）' : ''}</figcaption></figure>
              <figure>{#each sel.cards.filter((c) => cardImg.has(c)).slice(0, 1) as c (c)}<img src={cardImg.get(c)} use:retryImg={cardImg.get(c)} alt={c} />{:else}<div class="noimg">沒有對照卡圖</div>{/each}<figcaption>對照卡圖</figcaption></figure>
            </div>
            <div class="bar">
              {#each sel.actions as a (a.name)}<button class:on={act?.name === a.name} onclick={() => { actName = a.name; }}>{a.name}（{a.frames} 幀）</button>{/each}
            </div>
            <div class="bar">
              <button onclick={() => step(-1)} aria-label="上一幀">◀</button><button onclick={() => { playing = !playing; }}>{playing ? '暫停' : '播放'}</button><button onclick={() => step(1)} aria-label="下一幀">▶</button>
              {#each [0.25, 0.5, 1] as s (s)}<button class:on={speed === s} onclick={() => { speed = s; }}>{s}×</button>{/each}
              <button class:on={flip} onclick={() => { flip = !flip; }}>左右翻轉</button>
              <button onclick={() => { bg = bg === 'check' ? 'light' : bg === 'light' ? 'dark' : 'check'; }}>換背景</button>
            </div>
            <p class="names">用在：{sel.cards.join('、')}</p><p class="names">官方身高：{sel.height ? `${sel.height} m（對戰時自動照身高縮放，這裡是原圖大小）` : '沒有填'}</p>{#if sel.note}<p class="names">小秘書備註：{sel.note}</p>{/if}
            <label>要重畫的原因<textarea bind:value={note} oninput={() => { noteTouched = true; }} rows="2" maxlength="300"></textarea></label>{#if lastNote}<p class="names">上次要求重畫的原因：{lastNote}</p>{/if}
            <div class="bar"><button class="ok" onclick={() => verdict('pass')} disabled={saving || !canPass}>✓ 通過</button><button class="no" onclick={() => verdict('redo')} disabled={saving}>要重畫</button>{#if fxStatus(sel, reviews) !== 'new'}<button onclick={() => verdict(null)} disabled={saving}>改回待看</button>{/if}</div>
            {#if act && sheet}<details><summary>看全部幀</summary><img class="sheet bg-{bg}" src={act.url} use:retryImg={act.url} alt="{sel.name} {act.name} 全部幀" /></details>{/if}
          </section>
        {/if}
      </div>
    {/if}
    {#each [reviewErr, saveErr].filter(Boolean) as e (e)}<p class="err" role="alert">{e}</p>{/each}
    {#if redo}<section><h2>給小秘書的重畫清單</h2><button onclick={copyRedo}>{copied ? '已複製' : '複製'}</button><pre>{redo}</pre></section>{/if}
  {/if}
</main>

<style>
  main { max-width: 1100px; margin: 0 auto; padding: 16px; font: 15px/1.5 system-ui, 'Microsoft JhengHei', sans-serif; color: #1a2332; background: #f5f7fa; min-height: 100vh; box-sizing: border-box; }
  header, .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 10px; }
  h1 { font-size: 20px; margin: 0 auto 0 0; } h2 { font-size: 17px; margin: 0 0 8px; } h2 small { color: #5a6878; font-weight: 400; }
  button, input, textarea { font: inherit; } button { min-height: 38px; padding: 6px 12px; border: 1px solid #c5cdd7; border-radius: 8px; background: #fff; color: inherit; cursor: pointer; }
  button:disabled { opacity: .5; cursor: default; } button.on { background: #2f5fc4; border-color: #2f5fc4; color: #fff; } .ok { background: #1d7a3f; color: #fff; } .no { background: #b3261e; color: #fff; }
  input { min-height: 38px; padding: 6px 10px; border: 1px solid #c5cdd7; border-radius: 8px; flex: 1 1 180px; min-width: 0; box-sizing: border-box; font-size: 16px; }
  textarea { display: block; width: 100%; box-sizing: border-box; border: 1px solid #c5cdd7; border-radius: 8px; padding: 8px; margin: 4px 0 8px; font-size: 16px; }
  .cols { display: grid; grid-template-columns: 250px minmax(0, 1fr); gap: 16px; align-items: start; } .list { list-style: none; margin: 0; padding: 0; max-height: 75vh; overflow-y: auto; }
  .list button { width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 8px; text-align: left; margin-bottom: 4px; } .list .sel { outline: 2px solid #2f5fc4; }
  .list b { overflow-wrap: anywhere; } .list small { flex: none; } .s-pass { color: #1d7a3f; } .s-redo { color: #b3261e; } .s-new { color: #5a6878; }
  .view { display: flex; gap: 12px; align-items: flex-start; margin-bottom: 10px; } figure { margin: 0; flex: 1 1 0; min-width: 0; text-align: center; } canvas, figure img { width: 100%; max-width: 384px; border-radius: 8px; }
  .noimg { padding: 40px 0; color: #5a6878; } .names { overflow-wrap: anywhere; margin: 4px 0; } .err { color: #b3261e; } pre { white-space: pre-wrap; overflow-wrap: anywhere; background: #fff; padding: 10px; border-radius: 8px; }
  .sheet { max-width: 100%; margin-top: 8px; } .bg-light { background: #fff; } .bg-dark { background: #18231c; } .bg-check { background: repeating-conic-gradient(#d9dee5 0 25%, #fff 0 50%) 0 0 / 24px 24px; }
  @media (max-width: 760px) { .cols { grid-template-columns: minmax(0, 1fr); } .list { max-height: 180px; } }
</style>
