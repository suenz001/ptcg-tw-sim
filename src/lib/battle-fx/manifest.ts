/**
 * ⭐v6.784 對戰動畫素材的目錄（index.json）判讀，唯一一份：後台「動畫檢查」頁現在用，之後對戰播放也用。
 *   素材放在獨立倉庫 suenz001/ptcg-tw-sim-fx（GitHub Pages），由小秘書上傳；這裡只讀、不信任內容（檔名、尺寸、幀數都要檢查）。
 *   動作種類與幀數都由目錄決定 ⇒ 增加幀數、增加動作不用改程式。
 */
export const FX_BASE = 'https://suenz001.github.io/ptcg-tw-sim-fx/';
export const FX_MAX_FRAMES = 60, FX_MAX_CELL = 1024, FX_MAX_SHEET = 4096;

export interface FxAction { name: string; file: string; url: string; frames: number; cols: number; rows: number; fps: number; hit: number | null; loop: boolean }
export interface FxItem {
  key: string; name: string; cards: string[]; rev: number; /** 圖片指紋（上傳工具算的）：圖一換就不同 */ sig: string; w: number; h: number; anchor: [number, number]; facing: 'left' | 'right'; note: string;
  /** 官方身高（公尺）與身體在圖裡的 px（上傳工具量的）；沒有就照原圖大小 */ height: number | null; body: number | null;
  actions: FxAction[]; errors: string[];
}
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
      if (!/^[a-z][a-z0-9-]{0,23}$/.test(an2) || !/^[a-z0-9][a-z0-9-]*\.(webp|png)$/.test(file) || frames === null || cols === null || fps === null) { errors.push(`動作 ${an2.slice(0, 24)} 的資料不對`); continue; }
      const rows = Math.ceil(frames / cols);
      if (cols * w > FX_MAX_SHEET || rows * h > FX_MAX_SHEET) errors.push(`動作 ${an2} 的大圖超過 ${FX_MAX_SHEET}px`);
      const hit = a.hit === undefined || a.hit === null ? null : int(a.hit, 1, frames); if (a.hit != null && hit === null) errors.push(`動作 ${an2} 的 hit 超出幀數`);
      actions.push({ name: an2, file, url: `${FX_BASE}fx/${key}/${file}?r=${rev}-${/^[0-9a-f]+$/.test(sig) ? sig : 0}`, frames, cols, rows, fps, hit, loop: a.loop === true });
    }
    if (!actions.some((a) => a.name === 'attack')) errors.push('沒有 attack 動作'); if (!actions.some((a) => a.name === 'hurt')) errors.push('沒有 hurt 動作');
    const height = typeof d.height === 'number' && d.height >= 0.1 && d.height <= 100 ? d.height : null, body = int(d.body, 8, FX_MAX_CELL);
    items.push({ key, name, cards, rev, sig, w, h, anchor: [ax ?? 0, ay ?? 0], facing, note: str(d.note, 300), height, body, actions, errors });
  }
  return { items, error: '' };
}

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
/** 複製給小秘書的重畫清單 */
export function fxRedoText(items: readonly FxItem[], reviews: Record<string, FxReview>): string {
  const rows = items.filter((it) => fxStatus(it, reviews) === 'redo' || it.errors.length).map((it) => {
    const why = [fxStatus(it, reviews) === 'redo' ? reviews[it.key].note || '不符合，請重畫' : '', ...it.errors].filter(Boolean).join('；');
    return `- ${it.key}（${it.name}，目前 rev ${it.rev}）：${why}`;
  });
  return rows.length ? `以下動畫請修正後重新上傳，每一隻的 rev 要加 1：\n${rows.join('\n')}` : '';
}
