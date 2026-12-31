import { base } from '$app/paths';

// 列表與卡片出處都按卡包代號取本站封面，舊快取中的外部網址也不會影響顯示。
export function coverUrl(code: string): string {
  return /^[A-Za-z0-9-]+$/.test(code) ? `${base}/covers/${code}.webp` : '';
}

/** 「出自於卡包」卡片需要的卡包摘要欄位（index.json 的子集） */
export type SetLite = { code: string; name: string; releaseDate?: string | null; cardCount?: number; coverImageUrl?: string };
