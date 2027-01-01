/**
 * ⭐v6.750 自己的名片（暱稱、頭像）→ 本機存檔（accountCache：帳號圖示、積分賽頁「我」的頭像都讀它）。
 *   平常由名片面板讀取／儲存時順手寫入，不另外發請求；ensureMyProfileCached 只補「這台瀏覽器從沒讀過名片」的情況，之後不再讀。
 */
import { get } from 'svelte/store';
import { accountCache, writeAccountCache } from '$lib/account/account-store';
import { friendsCtxFromAuth } from '$lib/friends/auth-ctx';
import { fetchMyProfile, type PlayerProfileSelf } from './profile-api';

export function cacheMyProfile(uid: string, p: PlayerProfileSelf): void {
  writeAccountCache({ uid, anon: false, nick: p.nick || p.defaultNick || '', avatar: p.avatar ?? null, frame: p.avatarFrame ?? null, named: !!p.nick });
}

let tried = '';   // 這次開頁已經試過的帳號（失敗也不重試）
let reading: Promise<void> = Promise.resolve();   // ⭐v6.778 還在讀 ⇒ 後來的人一起等同一次
export function ensureMyProfileCached(uid: string): Promise<void> {
  const has = () => { const c = get(accountCache); return !!c && c.uid === uid && c.named; };   // ⭐v6.778 舊存檔的名稱可能是 Google 名字 ⇒ 要重讀一次
  if (!uid || has()) return Promise.resolve();
  if (tried !== uid) { tried = uid; reading = read(uid, has); }
  return reading;
}
async function read(uid: string, has: () => boolean): Promise<void> {
  const ctx = await friendsCtxFromAuth();
  if (!ctx?.token || ctx.uid !== uid) return;
  const r = await fetchMyProfile(ctx);
  // 讀取期間換了帳號或登出 ⇒ 不寫（不可把舊帳號寫回來）；期間剛存好新名片 ⇒ 也不寫（不可用舊資料蓋回去）
  if (r.ok && !r.stale && !has() && (await friendsCtxFromAuth())?.uid === uid && !has()) cacheMyProfile(uid, r.data);
}
