export interface DeckImageCard {
  name: string;
  imageUrl: string;
  count: number;
}

const CARD_WIDTH = 245;
const CARD_HEIGHT = 342;
const GAP = 8;

export function deckImageLayout(count: number): { columns: number; width: number; height: number } {
  let rows = 1;
  let columns = Math.max(1, count);
  let bestDiff = Infinity;
  for (let candidate = 1; candidate <= Math.min(count, 10); candidate++) {
    const cols = Math.ceil(count / candidate);
    const diff = Math.abs(cols * CARD_WIDTH / (candidate * CARD_HEIGHT) - 4 / 3);
    if (diff < bestDiff) {
      rows = candidate;
      columns = cols;
      bestDiff = diff;
    }
  }
  return { columns, width: columns * (CARD_WIDTH + GAP) + GAP, height: rows * (CARD_HEIGHT + GAP) + GAP };
}

function loadExportImage(url: string, signal?: AbortSignal): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const timer = setTimeout(() => failed(), 30000);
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
    img.src = 'https://images.weserv.nl/?url=' + encodeURIComponent(url.replace(/^https?:\/\//, ''));
  });
}

/** 供牌組編輯器與公布欄共用，依傳入的顯示順序畫卡圖與實際張數。 */
export async function renderDeckImage(cards: readonly DeckImageCard[], signal?: AbortSignal): Promise<Blob> {
  if (cards.length === 0) throw new Error('牌組沒有卡片。');
  const snapshot = cards.map(({ name, imageUrl, count }) => ({ name, imageUrl, count }));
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
      ctx.drawImage(image, x, y, CARD_WIDTH, CARD_HEIGHT);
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
