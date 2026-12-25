/**
 * ⭐v6.743 積分賽頁的顯示計算（純函式，零 import；守衛直接實跑）。
 *   伺服器給什麼就顯示什麼，這裡只做「怎麼排版成文字」。
 */
export interface ViewTier { name: string; min: number; frame?: string | null }

/** 開放時段的文字：所有日子同一個時段 ⇒「10:00～03:00」；不同日子不同時段 ⇒「依公告時段」；沒有設定 ⇒「暫停開放」。 */
export function rankedWindowText(windows: ReadonlyArray<{ days: number[]; start: string; end: string }> | null | undefined): string {
  if (!Array.isArray(windows) || !windows.length) return '暫停開放';
  if (windows.length === 1 && Array.isArray(windows[0].days) && windows[0].days.length === 7) {
    const w = windows[0];
    return w.start === w.end ? '全天' : w.start + '～' + w.end;
  }
  return '依公告時段';
}

/**
 * 離下一個階級還差幾分。cur＝目前階級（分數 ≥ 門檻的最高一階），next＝下一階（沒有 ⇒ null，已是最高階）。
 * pct＝在這一階裡走了多少（0～100）；最高階一律 100。
 */
export function rankedProgress(rating: number, tiers: ReadonlyArray<ViewTier>): { cur: ViewTier; next: ViewTier | null; need: number; pct: number } | null {
  if (!Array.isArray(tiers) || !tiers.length || !Number.isFinite(rating)) return null;
  let idx = 0;
  for (let i = 0; i < tiers.length; i++) if (rating >= tiers[i].min) idx = i;
  const cur = tiers[idx];
  const next = idx + 1 < tiers.length ? tiers[idx + 1] : null;
  if (!next) return { cur, next: null, need: 0, pct: 100 };
  const span = next.min - cur.min;
  const pct = span > 0 ? Math.max(0, Math.min(100, Math.round(((rating - cur.min) / span) * 100))) : 0;
  return { cur, next, need: Math.max(0, Math.ceil(next.min - rating)), pct };
}

/** 階級顏色的 class（依序號；超過 6 階的沿用最後一個顏色以外的預設色）。 */
export function rankedTierClass(i: number | null | undefined): string {
  return Number.isInteger(i) && (i as number) >= 0 && (i as number) <= 5 ? 't' + i : '';
}

/** 對戰時間（台北時間顯示 M/D HH:mm；伺服器給的是毫秒）。 */
export function rankedTimeText(ms: number | null | undefined): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return '';
  const t = new Date(ms + 480 * 60000);
  const p = (n: number) => String(n).padStart(2, '0');
  return (t.getUTCMonth() + 1) + '/' + t.getUTCDate() + ' ' + p(t.getUTCHours()) + ':' + p(t.getUTCMinutes());
}

/**
 * ⭐v6.744（Sol 審查 P2-7）名片編輯器儲存積分賽外框：選擇沒變 ⇒ 不送；有變 ⇒ 送出「呼叫當下」的選擇，
 *   成功後回傳的 saved 是送出去的那一個（等回應期間玩家又改選 ⇒ 改選的不會被當成已儲存，下次儲存照樣會送）。
 */
export async function rankedSaveFrameChoice<R extends { ok: boolean }>(
  chosen: string | null, saved: string | null, send: (frame: string | null) => Promise<R>,
): Promise<{ sent: false; saved: string | null } | { sent: true; saved: string | null; res: R }> {
  if (chosen === saved) return { sent: false, saved };
  const frame = chosen;
  const res = await send(frame);
  return { sent: true, saved: res.ok ? frame : saved, res };
}

/** ⭐v6.765 「我的積分」太久沒打的提醒：已經在扣 ⇒ 扣了幾分；一天內要開始扣 ⇒ 期限；其餘 ⇒ 規則。沒有這條規則、或分數還沒到門檻 ⇒ 空字串。 */
export function rankedIdleText(d: { floor: number; days: number; perDay: number; pts: number; nextAt: number | null } | null | undefined, now: number): string {
  if (!d) return '';
  if (d.pts > 0) return '太久沒打，已扣 ' + d.pts + ' 分' + (d.nextAt ? '；打完一場計分的對局就不再扣' : '');
  if (!d.nextAt) return '';
  if (d.nextAt - now < 86400000) return rankedTimeText(Math.max(now, d.nextAt)) + ' 前沒打，會開始每天扣 ' + d.perDay + ' 分';
  return d.floor + ' 分以上，連續 ' + d.days + ' 天沒打會每天扣 ' + d.perDay + ' 分';
}
/** ⭐v6.746 錦標賽獎勵說明：一種賽事一行（全部是 0 ⇒ 空字串，不顯示）。 */
export function rankedRewardRule(points: readonly number[] | null | undefined, minPlayers: number): string {
  const names = ['冠軍', '亞軍', '四強'];
  const parts = (points ?? []).slice(0, 3).map((p, i) => (p > 0 ? names[i] + ' +' + p : '')).filter(Boolean);
  return parts.length ? parts.join('、') + '（至少 ' + minPlayers + ' 人上場）' : '';
}
/** ⭐v6.746 一筆獎勵的狀態文字（placing：本人還在定級）。 */
export function rankedRewardNote(r: { status: string; skip?: string | null }, placing: boolean): string {
  if (r.status === 'applied') return '已入帳';
  if (r.status === 'skipped') return r.skip === 'cap' ? '已達本季上限' : '未發放';
  return placing ? '完成定級後入帳' : '等待入帳';
}
