// ⭐ v6.617：卡包封面網址的唯一一份（Rule 38）—— 卡包列表的磚（/cards）與「出自於卡包」卡片（SetSourceCard）共用。
// coverImageUrl 可能是絕對網址（官網卡圖、archive 圖）或站內相對路徑（例 "covers/SV5a.png"）。
import { base } from '$app/paths';
import { cardThumb, isCardThumb } from './thumb';

// v6.771 封面是官網卡圖 ⇒ 跟著後台「卡圖來源」走（官網 2026-12-27～2027-01-04 停機時不會空白）；
//   官網活動頁的橫幅沒有備用圖 ⇒ 改用那一包的主打卡。卡圖來源選官方原圖時照舊。
const BANNER_CARD: Record<string, string> = { m5: 'tw00019190', m6: 'tw00019608', m6a: 'tw00019929', m7: 'tw00020184' };

export function coverUrl(url: string | undefined | null): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) {
    const card = BANNER_CARD[/\/tw\/archive\/special\/card\/(m\w+)\//.exec(url)?.[1] ?? ''];
    const thumb = cardThumb(card ? `https://asia.pokemon-card.com/tw/card-img/${card}.png` : url);
    return isCardThumb(thumb) ? thumb : url;
  }
  return `${base}/${url.replace(/\.png$/, '.webp')}`;   // v6.772 站內封面改用 400px WebP（scripts/gen-covers.py；原檔 7.1MB → 0.7MB）
}

/** 「出自於卡包」卡片需要的卡包摘要欄位（index.json 的子集） */
export type SetLite = { code: string; name: string; releaseDate?: string | null; cardCount?: number; coverImageUrl?: string };
