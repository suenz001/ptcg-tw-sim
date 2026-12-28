import { getDirectoryCards, getDirectorySets } from '$lib/server/cardIndex';
import type { PageServerLoad } from './$types';

// v6.773 卡包目錄（建置期產生的靜態頁）：讓每張單卡頁都有站內連結可以走到，不必只靠 sitemap。
export const load: PageServerLoad = () => ({
  sets: getDirectorySets().map((s) => ({ code: s.code, name: s.name, releaseDate: s.releaseDate ?? '', n: getDirectoryCards(s.code).length })),
});
