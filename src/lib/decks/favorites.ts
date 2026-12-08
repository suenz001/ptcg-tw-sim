// v5.310: 常用卡牌 (favorites) — 本地 localStorage 持久化
// 跟 deck storage 同 pattern (loadDecks / saveDecks). 雲端同步走 favoritesCloud.ts.

const KEY = 'ptcg-tw-sim:favorites';

function browserOnly<T>(fallback: T, fn: () => T): T {
  if (typeof localStorage === 'undefined') return fallback;
  try { return fn(); } catch { return fallback; }
}

// >>> v6704-favorite-write-reduction
export interface LocalFavoriteSnapshot {
  values: Set<string>;
  pendingOwner?: string;
  readRetryUid?: string;
}

export function readLocalFavoriteSnapshot(): LocalFavoriteSnapshot {
  return browserOnly<LocalFavoriteSnapshot>({ values: new Set() }, () => {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { values: new Set() };
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return { values: new Set() };
    const metadata = parsed.find((item) => item !== null && typeof item === 'object' && item.favoriteSync === 1);
    return {
      values: new Set(parsed.filter((x): x is string => typeof x === 'string')),
      pendingOwner: typeof metadata?.pendingOwner === 'string' ? metadata.pendingOwner : undefined,
      readRetryUid: typeof metadata?.readRetryUid === 'string' ? metadata.readRetryUid : undefined,
    };
  });
}

/** 保留舊版能讀的卡號陣列格式，讓內容與待同步標記在同一次本機寫入生效。 */
export function saveLocalFavoriteSnapshot(snapshot: LocalFavoriteSnapshot): { ok: true } | { ok: false; error: string } {
  if (typeof localStorage === 'undefined') return { ok: true };
  try {
    const { values, pendingOwner, readRetryUid } = snapshot;
    const metadata = pendingOwner || readRetryUid ? [{ favoriteSync: 1, pendingOwner, readRetryUid }] : [];
    localStorage.setItem(KEY, JSON.stringify([...values, ...metadata]));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e || '本機常用卡牌儲存失敗') };
  }
}
// <<< v6704-favorite-write-reduction

/** 讀取本地常用卡牌 cardId 集合 (純讀, 不變更 storage). */
export function loadFavorites(): Set<string> {
  return readLocalFavoriteSnapshot().values;
}

/** 寫入本地並回報是否成功（不靜默吞錯）. */
export function saveFavoritesChecked(set: Set<string>): { ok: true } | { ok: false; error: string } {
  return saveLocalFavoriteSnapshot({ values: set });
}

/** 寫入本地. caller 應自己先 mutate set, 再呼叫此函式. */
export function saveFavorites(set: Set<string>): boolean {
  return saveFavoritesChecked(set).ok;
}
