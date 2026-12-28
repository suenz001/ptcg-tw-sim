import { officialImagesDown, thumbOf } from '$lib/cards/thumb';

export interface DeckImageCard {
  name: string;
  imageUrl: string;
  count: number;
  stadiumSide?: 0 | 1;
}

const CARD_WIDTH = 245;
const CARD_HEIGHT = 342;
const GAP = 8;

/** ⭐v6.708 站長（2026-12-09）：牌組圖固定一排 7 張，多的往下一列排（原本依 4:3 比例算欄數，會在 4～9 張之間跳動）。
 *  公布欄的牌組圖格子（DeckImageGrid）與下載的 PNG 共用這個值。 */
export const DECK_IMAGE_COLUMNS = 7;

export function deckImageLayout(count: number): { columns: number; width: number; height: number } {
  // 不滿 7 種卡時 PNG 只畫實際張數那麼寬（不留空格）；畫面上的格子一律 7 欄，卡片大小不變
  const columns = Math.max(1, Math.min(DECK_IMAGE_COLUMNS, count));
  const rows = Math.max(1, Math.ceil(count / columns));
  return { columns, width: columns * (CARD_WIDTH + GAP) + GAP, height: rows * (CARD_HEIGHT + GAP) + GAP };
}

/** v6.770 圖片代理也是去官網抓；官網停機時改用本站圖庫的縮圖（450px，畫到 245px 的格子夠清楚）。 */
async function loadExportImage(url: string, signal?: AbortSignal): Promise<HTMLImageElement> {
  const thumb = thumbOf(url), proxy = 'https://images.weserv.nl/?url=' + encodeURIComponent(url.replace(/^https?:\/\//, ''));
  // v6.771 縮圖剛好抓失敗 ⇒ 隔 1、3 秒再抓，不讓一張圖毀掉整張匯出
  const loadThumb = async (): Promise<HTMLImageElement> => {
    for (const wait of [1000, 3000]) {
      try { return await loadCorsImage(thumb, signal, 10000); } catch (error) { if (signal?.aborted) throw error; }
      await new Promise((ok) => setTimeout(ok, wait));
    }
    return loadCorsImage(thumb + '?_r=' + Date.now(), signal);
  };
  if (thumb && officialImagesDown()) return loadThumb();
  try {
    return await loadCorsImage(proxy, signal, thumb ? 8000 : 30000);
  } catch (error) {
    if (!thumb || signal?.aborted) throw error;
    return loadThumb();
  }
}
function loadCorsImage(src: string, signal?: AbortSignal, waitMs = 30000): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const timer = setTimeout(() => failed(), waitMs);
    const clear = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancelled);
      img.onload = img.onerror = null;
    };
    const failed = () => {
      clear();
      img.removeAttribute('src');
      reject(new Error('卡圖載入失敗，請稍後再試。'));
    };
    const cancelled = () => {
      clear();
      img.removeAttribute('src');
      reject(new DOMException('取消下載', 'AbortError'));
    };
    if (signal?.aborted) { cancelled(); return; }
    signal?.addEventListener('abort', cancelled, { once: true });
    img.crossOrigin = 'anonymous';
    img.onload = () => { clear(); resolve(img); };
    img.onerror = failed;
    img.src = src;
  });
}

/** 供牌組編輯器與公布欄共用，依傳入的顯示順序畫卡圖與實際張數。 */
export async function renderDeckImage(cards: readonly DeckImageCard[], signal?: AbortSignal): Promise<Blob> {
  if (cards.length === 0) throw new Error('牌組沒有卡片。');
  const snapshot = cards.map(({ name, imageUrl, count, stadiumSide }) => ({ name, imageUrl, count, stadiumSide }));
  const { columns, width, height } = deckImageLayout(snapshot.length);
  const requests = new Map<string, Promise<HTMLImageElement>>();
  const images = await Promise.all(snapshot.map(card => {
    if (!card.imageUrl) return null;
    let request = requests.get(card.imageUrl);
    if (!request) {
      request = loadExportImage(card.imageUrl, signal);
      requests.set(card.imageUrl, request);
    }
    return request;
  }));

  if (signal?.aborted) throw new DOMException('取消下載', 'AbortError');
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('這個瀏覽器目前無法產生牌組圖片。');
  ctx.fillStyle = '#e8e8e8';
  ctx.fillRect(0, 0, width, height);
  snapshot.forEach((card, i) => {
    const x = GAP + i % columns * (CARD_WIDTH + GAP);
    const y = GAP + Math.floor(i / columns) * (CARD_HEIGHT + GAP);
    const image = images[i];
    if (image) {
      if (card.stadiumSide === undefined) {
        ctx.drawImage(image, x, y, CARD_WIDTH, CARD_HEIGHT);
      } else {
        const halfWidth = image.naturalWidth / 2;
        ctx.drawImage(image, card.stadiumSide * halfWidth, 0, halfWidth, image.naturalHeight, x, y, CARD_WIDTH, CARD_HEIGHT);
      }
    } else {
      ctx.fillStyle = '#3c4240';
      ctx.fillRect(x, y, CARD_WIDTH, CARD_HEIGHT);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(card.name, x + CARD_WIDTH / 2, y + CARD_HEIGHT / 2, CARD_WIDTH - 20);
    }
    const size = 56;
    const bx = x + CARD_WIDTH - GAP - size;
    const by = y + CARD_HEIGHT - GAP - size;
    const r = 8;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.beginPath();
    ctx.moveTo(bx + r, by);
    ctx.lineTo(bx + size - r, by);
    ctx.quadraticCurveTo(bx + size, by, bx + size, by + r);
    ctx.lineTo(bx + size, by + size - r);
    ctx.quadraticCurveTo(bx + size, by + size, bx + size - r, by + size);
    ctx.lineTo(bx + r, by + size);
    ctx.quadraticCurveTo(bx, by + size, bx, by + size - r);
    ctx.lineTo(bx, by + r);
    ctx.quadraticCurveTo(bx, by, bx + r, by);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 36px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(card.count), bx + size / 2, by + size / 2 + 2);
  });

  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('無法產生 PNG 圖片。');
  return blob;
}

export function downloadDeckImage(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = (name.trim() || '牌組') + '.png';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
