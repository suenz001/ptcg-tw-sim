/**
 * ⭐v6.784 對戰動畫素材的目錄（index.json）判讀，唯一一份：後台「動畫檢查」頁現在用，之後對戰播放也用。
 *   素材放在獨立倉庫 suenz001/ptcg-tw-sim-fx（GitHub Pages），由小秘書上傳；這裡只讀、不信任內容（檔名、尺寸、幀數都要檢查）。
 *   動作種類與幀數都由目錄決定 ⇒ 增加幀數、增加動作不用改程式。
 */
export const FX_BASE = 'https://suenz001.github.io/ptcg-tw-sim-fx/';
export const FX_MAX_FRAMES = 60, FX_MAX_CELL = 1024, FX_MAX_SHEET = 4096, /** 一個特效全部圖層的像素（解碼後約 48MB，再大低階手機會當掉） */ FX_MAX_EFFECT_PX = 12e6;

export interface FxAction { name: string; file: string; url: string; frames: number; cols: number; rows: number; fps: number; hit: number | null; loop: boolean }
export interface FxItem {
  key: string; name: string; cards: string[]; rev: number; /** 圖片指紋（上傳工具算的）：圖一換就不同 */ sig: string; w: number; h: number; anchor: [number, number]; facing: 'left' | 'right'; note: string;
  /** 官方身高（公尺）與身體在圖裡的 px（上傳工具量的）；沒有就照原圖大小 */ height: number | null; body: number | null;
  actions: FxAction[]; errors: string[];
}
/** 檔名只准同資料夾內的單一檔名 */
const FILE_OK = /^[a-z0-9][a-z0-9-]*\.(webp|png)$/;
/** 換圖就換網址，不會看到舊圖 */
const fileUrl = (dir: string, file: string, rev: number, sig: string): string => `${FX_BASE}${dir}/${file}?r=${rev}-${/^[0-9a-f]+$/.test(sig) ? sig : 0}`;
const int = (v: unknown, lo: number, hi: number): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : null);
const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export function parseFxIndex(raw: unknown): { items: FxItem[]; error: string } {
  const src = raw as { v?: unknown; items?: unknown } | null;
  if (!src || typeof src !== 'object' || src.v !== 1 || !src.items || typeof src.items !== 'object' || Array.isArray(src.items)) return { items: [], error: 'index.json 格式不對' };
  const owner = new Map<string, string>(), items: FxItem[] = [];
  for (const [key, v] of Object.entries(src.items as Record<string, unknown>)) {
    const d = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, errors: string[] = [];
    if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(key)) { items.push({ key: `${items.length + 1}#${key.slice(0, 40)}`, name: '', cards: [], rev: 0, sig: '', w: 0, h: 0, anchor: [0, 0], facing: 'right', note: '', height: null, body: null, actions: [], errors: ['代號只能用小寫英文、數字、-'] }); continue; }
    const name = str(d.name, 40); if (!name) errors.push('沒有 name');
    const cards = (Array.isArray(d.cards) ? d.cards : []).map((c) => str(c, 40)).filter(Boolean);
    if (!cards.length) errors.push('沒有 cards（對應的卡名）');
    for (const c of cards) { if (owner.has(c)) errors.push(`「${c}」已經對應到 ${owner.get(c)}`); else owner.set(c, key); }
    const rev = int(d.rev, 1, 9999) ?? 0; if (!rev) errors.push('rev 要是 1 以上的整數');
    const sig = str(d.sig, 64); if (!/^[0-9a-f]{8,64}$/.test(sig)) errors.push('沒有圖片指紋（要用 tools/build.mjs 產生目錄）');
    const cell = Array.isArray(d.cell) ? d.cell : [], w = int(cell[0], 16, FX_MAX_CELL) ?? 0, h = int(cell[1], 16, FX_MAX_CELL) ?? 0; if (!w || !h) errors.push('cell（單格寬高）不對');
    const an = Array.isArray(d.anchor) ? d.anchor : [], ax = int(an[0], 0, w), ay = int(an[1], 0, h); if (ax === null || ay === null) errors.push('anchor（腳底位置）不對');
    const facing = d.facing === 'left' ? 'left' : 'right'; if (d.facing !== 'left' && d.facing !== 'right') errors.push('facing 要是 left 或 right');
    const actions: FxAction[] = [];
    for (const [an2, av] of Object.entries((d.actions && typeof d.actions === 'object' ? d.actions : {}) as Record<string, unknown>)) {
      const a = (av && typeof av === 'object' ? av : {}) as Record<string, unknown>;
      const frames = int(a.frames, 1, FX_MAX_FRAMES), cols = int(a.cols, 1, FX_MAX_FRAMES), fps = int(a.fps, 1, 60), file = str(a.file, 80);
      // 檔名只准同資料夾內的單一檔名：不可以指到別的網址或上層
      if (!/^[a-z][a-z0-9-]{0,23}$/.test(an2) || !FILE_OK.test(file) || frames === null || cols === null || fps === null) { errors.push(`動作 ${an2.slice(0, 24)} 的資料不對`); continue; }
      const rows = Math.ceil(frames / cols);
      if (cols * w > FX_MAX_SHEET || rows * h > FX_MAX_SHEET) errors.push(`動作 ${an2} 的大圖超過 ${FX_MAX_SHEET}px`);
      const hit = a.hit === undefined || a.hit === null ? null : int(a.hit, 1, frames); if (a.hit != null && hit === null) errors.push(`動作 ${an2} 的 hit 超出幀數`);
      actions.push({ name: an2, file, url: fileUrl(`fx/${key}`, file, rev, sig), frames, cols, rows, fps, hit, loop: a.loop === true });
    }
    if (!actions.some((a) => a.name === 'attack')) errors.push('沒有 attack 動作'); if (!actions.some((a) => a.name === 'hurt')) errors.push('沒有 hurt 動作');
    const height = typeof d.height === 'number' && d.height >= 0.1 && d.height <= 100 ? d.height : null, body = int(d.body, 8, FX_MAX_CELL);
    items.push({ key, name, cards, rev, sig, w, h, anchor: [ax ?? 0, ay ?? 0], facing, note: str(d.note, 300), height, body, actions, errors });
  }
  return { items, error: '' };
}

/**
 * ⭐v6.788 特效也是素材倉庫的資料（站長 2027-01-02：以後特效能叫小秘書改，要保留擴充性）。
 *   用在哪裡：moves「卡名|招式」或「招式」、types 屬性；愈明確的優先。沒有對應的就用程式內建的特效。
 *   圖層：什麼時候（蓄力 charge／飛過去 shot／打中 hit）、放在誰身上、多大、怎麼疊。設定寫錯就整個不用，不影響對戰。
 */
export interface FxLayer { file: string; url: string; w: number; h: number; frames: number; cols: number; rows: number; fps: number; at: 'charge' | 'shot' | 'hit'; on: 'attacker' | 'target' | 'ground' | 'screen'; scale: number; dx: number; dy: number; delay: number; add: boolean; loop: boolean }
export interface FxStyle { /** 主色、亮色、深色 */ colors: [string, string, string] | null; mode: 'shot' | 'rush' | 'still' | null; slash: boolean | null; /** 定格毫秒 */ stop: number | null; /** 震動 px */ shake: number | null; /** false＝不要程式內建的打擊特效 */ builtin: boolean }
export interface FxEffect { /** 前面有 fx_，不會跟寶可夢的代號重複 */ key: string; name: string; rev: number; sig: string; note: string; types: string[]; moves: string[]; style: FxStyle; layers: FxLayer[]; errors: string[] }
const num = (v: unknown, lo: number, hi: number): number | null => (typeof v === 'number' && v >= lo && v <= hi ? v : null);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const one = <T extends string>(v: unknown, all: readonly T[]): T | null => (all.includes(v as T) ? (v as T) : null);
export function parseFxEffects(raw: unknown): FxEffect[] {
  const out: FxEffect[] = [], owner = new Map<string, string>();
  for (const [k, v] of Object.entries(obj((raw as { effects?: unknown } | null)?.effects))) {
    if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(k)) continue;
    const d = obj(v), errors: string[] = [], list = (x: unknown) => (Array.isArray(x) ? x : []).map((c) => str(c, 60)).filter(Boolean), name = str(d.name, 40), rev = int(d.rev, 1, 9999) ?? 0, sig = str(d.sig, 64); if (!name) errors.push('沒有 name'); if (!rev) errors.push('rev 要是 1 以上的整數'); if (!/^[0-9a-f]{8,64}$/.test(sig)) errors.push('沒有圖片指紋');
    const types = list(d.types), moves = list(d.moves); if (!types.length && !moves.length) errors.push('沒有寫用在哪裡（types 或 moves）');
    for (const x of [...types.map((t) => '屬性 ' + t), ...moves]) { if (owner.has(x)) errors.push(`「${x}」已經由 ${owner.get(x)} 使用`); else owner.set(x, k); }
    const s = obj(d.style), cs = Array.isArray(s.colors) && s.colors.length === 3 && s.colors.every((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)) ? (s.colors as [string, string, string]) : null; if (s.colors !== undefined && !cs) errors.push('colors 要是三個 #rrggbb');
    const style: FxStyle = { colors: cs, mode: one(s.mode, ['shot', 'rush', 'still']), slash: typeof s.slash === 'boolean' ? s.slash : null, stop: num(s.stop, 0, 600), shake: num(s.shake, 0, 30), builtin: s.builtin !== false };
    const layers: FxLayer[] = []; if (Array.isArray(d.layers) && d.layers.length > 6) errors.push('最多 6 層');
    for (const [i, l] of (Array.isArray(d.layers) ? d.layers.slice(0, 6) : []).entries()) {
      const a = obj(l), cell = Array.isArray(a.cell) ? a.cell : [], w = int(cell[0], 16, FX_MAX_CELL), h = int(cell[1], 16, FX_MAX_CELL), frames = int(a.frames, 1, FX_MAX_FRAMES), cols = int(a.cols, 1, FX_MAX_FRAMES), fps = int(a.fps, 1, 60), file = str(a.file, 80), at = one(a.at, ['charge', 'shot', 'hit']);
      if (!w || !h || !frames || !cols || !fps || !at || !FILE_OK.test(file) || cols * w > FX_MAX_SHEET || Math.ceil(frames / cols) * h > FX_MAX_SHEET) { errors.push(`第 ${i + 1} 層的資料不對`); continue; }
      layers.push({ file, url: fileUrl(`effects/${k}`, file, rev, sig), w, h, frames, cols, rows: Math.ceil(frames / cols), fps, at, on: one(a.on, ['attacker', 'target', 'ground', 'screen']) ?? (at === 'charge' ? 'attacker' : 'target'), scale: num(a.scale, 0.1, 6) ?? 1, dx: num(a.dx, -3, 3) ?? 0, dy: num(a.dy, -3, 3) ?? 0, delay: num(a.delay, 0, 1500) ?? 0, add: a.blend !== 'normal', loop: a.loop === true });
    }
    if (layers.reduce((n, l) => n + l.cols * l.w * l.rows * l.h, 0) > FX_MAX_EFFECT_PX) errors.push('圖太大（全部圖層合計不可以超過 1200 萬像素）');
    out.push({ key: 'fx_' + k, name, rev, sig, note: str(d.note, 300), types, moves, style, layers, errors });
  }
  return out;
}
/** 卡名|招式 → 招式 → 屬性 */
export const pickFxEffect = (all: readonly FxEffect[], card: string, move: string, type: string): FxEffect | null =>
  all.find((e) => e.moves.includes(`${card}|${move}`)) ?? all.find((e) => e.moves.includes(move)) ?? all.find((e) => e.types.includes(type)) ?? null;

/** 大圖實際尺寸對不對得上目錄 */
export function fxSheetError(it: Pick<FxItem, 'w' | 'h'>, a: Pick<FxAction, 'cols' | 'rows'>, w: number, h: number): string {
  const ew = a.cols * it.w, eh = a.rows * it.h;
  return w === ew && h === eh ? '' : `圖片是 ${w}×${h}，照資料應該是 ${ew}×${eh}`;
}

/** 檢查結果綁 rev 與圖片指紋：小秘書重新上傳就自動回到「待看」，就算忘了加 rev 也一樣 */
export type FxVerdict = 'pass' | 'redo';
export interface FxReview { rev: number; sig: string; v: FxVerdict; note: string; at: number }
export function readFxReviews(raw: unknown): Record<string, FxReview> {
  const out: Record<string, FxReview> = {}, src = (raw as { items?: unknown } | null)?.items;
  if (src && typeof src === 'object') for (const [k, v] of Object.entries(src as Record<string, Partial<FxReview>>)) if (v && (v.v === 'pass' || v.v === 'redo') && typeof v.rev === 'number') out[k] = { rev: v.rev, sig: str(v.sig, 64), v: v.v, note: str(v.note, 300), at: Number(v.at) || 0 };
  return out;
}
export function fxStatus(it: Pick<FxItem, 'key' | 'rev' | 'sig'>, reviews: Record<string, FxReview>): 'new' | FxVerdict {
  const r = reviews[it.key]; return r && r.rev === it.rev && r.sig === it.sig ? r.v : 'new';
}
/** ⭐v6.790 維護 AI 審過的清單（素材倉庫 reviewed.json）：{ v:1, ok:{ 代號:'rev-指紋' } }，特效代號前面有 fx_。圖一換就對不上，要重新審。 */
export function readFxChecked(raw: unknown): Record<string, string> {
  const d = raw as { v?: unknown; ok?: unknown } | null, ok = d?.v === 1 && d.ok && typeof d.ok === 'object' ? (d.ok as Record<string, unknown>) : {};
  return Object.fromEntries(Object.entries(ok).filter((e): e is [string, string] => typeof e[1] === 'string'));
}
/** 可以「一次通過」的：還沒看過、資料沒錯、維護 AI 審的就是這一版（站長按過要重畫的不算） */
export const fxBulkPass = <T extends Pick<FxItem, 'key' | 'rev' | 'sig' | 'errors'>>(all: readonly T[], reviews: Record<string, FxReview>, checked: Record<string, string>): T[] =>
  all.filter((it) => !it.errors.length && !!it.sig && Object.hasOwn(checked, it.key) && checked[it.key] === `${it.rev}-${it.sig}` && fxStatus(it, reviews) === 'new');
/** 複製給小秘書的重畫清單 */
export function fxRedoText(items: readonly Pick<FxItem, 'key' | 'name' | 'rev' | 'sig' | 'errors'>[], reviews: Record<string, FxReview>): string {
  const rows = items.filter((it) => fxStatus(it, reviews) === 'redo' || it.errors.length).map((it) => {
    const why = [fxStatus(it, reviews) === 'redo' ? reviews[it.key].note || '不符合，請重畫' : '', ...it.errors].filter(Boolean).join('；');
    return `- ${it.key.replace(/^fx_/, 'effects/')}（${it.name}，目前 rev ${it.rev}）：${why}`;
  });
  return rows.length ? `以下動畫請修正後重新上傳，每一隻的 rev 要加 1：\n${rows.join('\n')}` : '';
}
