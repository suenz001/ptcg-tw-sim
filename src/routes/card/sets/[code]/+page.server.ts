import { error } from '@sveltejs/kit';
import { getDirectoryCards, getDirectorySets } from '$lib/server/cardIndex';
import type { EntryGenerator, PageServerLoad } from './$types';

export const entries: EntryGenerator = () => getDirectorySets().map((s) => ({ code: s.code }));

export const load: PageServerLoad = ({ params }) => {
  const set = getDirectorySets().find((s) => s.code === params.code);
  if (!set) throw error(404, `找不到卡包 ${params.code}`);
  return { set: { code: set.code, name: set.name }, cards: getDirectoryCards(set.code) };
};
