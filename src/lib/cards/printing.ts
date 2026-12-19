// ⭐v6.739 同一張印刷（卡名＋卡包＋卡號）對應到哪一個卡片 id ——全站只有這一份判準。
//
// 為什麼要有這支：
//   ・官網對同一個「卡名＋卡包＋卡號」常給好幾個 id（全卡庫 517 組；例：謝米 M2a 012/193 有 3 個）。
//     這些 id 的規則欄位全部相同（只有 77 組繪師／卡圖不同），對戰上選哪個都一樣，但要選**固定的同一個**：
//     牌組編輯器的文字匯入與 admin 預組匯入（managed-presets.ts）原本一個取最後、一個取最小，358 組選得不一樣。
//   ・牌組編輯器原本只用「卡包-卡號」查卡，不看卡名：M-P-J 的卡號「M-P」底下同時有「樂園度假地」和 6 張「勝利之證」，
//     文字匯入「樂園度假地 M-P-J M-P」會被對成勝利之證（站長 2026-12-20 裁定要修）。
//
// 規則：
//   1. 同卡包＋卡號的候選，先照卡名挑；卡名一個都對不到時（官網改名等），只有在候選全部同一個卡名時才採用，否則對不到。
//   2. 排除下架卡（visibility.ts，與玩家端／admin 同一份）。
//   3. 剩下多張 ⇒ 取 id 數字最小的；非純數字 id（例：傳說競技場右半 19621-1）排在純數字之後、彼此用字串比。
import type { Card } from './types';
import { isHiddenFromPlayers } from './visibility';

/** 多張同一印刷的卡裡，固定選一張（排除下架卡後取最小 id）；全部被排除或空陣列回 undefined。 */
export function canonicalCard<T extends { id: string }>(cards: readonly T[]): T | undefined {
  const usable = cards.filter((c) => !isHiddenFromPlayers(c.id));
  if (usable.length === 0) return undefined;
  const key = (c: T): [number, number, string] => (/^\d+$/.test(c.id) ? [0, Number(c.id), ''] : [1, 0, c.id]);
  return usable.reduce((a, b) => {
    const x = key(a), y = key(b);
    if (x[0] !== y[0]) return x[0] < y[0] ? a : b;
    if (x[0] === 0) return x[1] <= y[1] ? a : b;
    return x[2] <= y[2] ? a : b;
  });
}

/** 「卡包-卡號」→ 該印刷的所有卡（含不同卡名，查的時候再照卡名挑） */
export function buildPrintingIndex<T extends Pick<Card, 'id' | 'name' | 'setCode' | 'collectorNumber'>>(cards: Iterable<T>): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const c of cards) {
    const k = `${c.setCode}-${c.collectorNumber}`;
    const arr = m.get(k);
    if (arr) arr.push(c); else m.set(k, [c]);
  }
  return m;
}

/**
 * 依「卡名＋卡包＋卡號」找卡（規則見檔頭）。name 給 null／空字串 ⇒ 只看卡包卡號（候選要全部同名才算對到）。
 * @returns 對到的那一張；對不到回 undefined
 */
export function findPrinting<T extends Pick<Card, 'id' | 'name' | 'setCode' | 'collectorNumber'>>(
  index: Map<string, T[]>, name: string | null | undefined, setCode: string | null | undefined, collectorNumber: string | null | undefined,
): T | undefined {
  const cands = index.get(`${setCode}-${collectorNumber}`);
  if (!cands || cands.length === 0) return undefined;
  const nm = (name ?? '').trim();
  const byName = nm ? cands.filter((c) => c.name === nm) : [];
  if (byName.length > 0) return canonicalCard(byName);
  const names = new Set(cands.map((c) => c.name));
  return names.size === 1 ? canonicalCard(cands) : undefined;
}

/**
 * ⭐v6.739（審查 P3）卡名退回比對用：同名的卡（照牌池順序）取第一張所屬的印刷，再在那個印刷裡用 canonicalCard 固定選一張。
 * 只把「同一印刷多 id 選哪個」收斂到同一份判準；選哪一個印刷維持舊行為（牌池順序第一個）。
 */
export function firstPrintingCard<T extends Pick<Card, 'id' | 'name' | 'setCode' | 'collectorNumber'>>(cards: readonly T[]): T | undefined {
  const first = cards[0];
  if (!first) return undefined;
  return canonicalCard(cards.filter((c) => c.setCode === first.setCode && c.collectorNumber === first.collectorNumber)) ?? first;
}

/** ⭐v6.739（複審 P3）歧義提示用：其他印刷的「卡包 · 卡號」，同一印刷的多個 id 只列一次，並排除已選中的那個印刷。 */
export function otherPrintingLabels<T extends Pick<Card, 'setCode' | 'collectorNumber'>>(cards: readonly T[], chosen: T | undefined): string[] {
  const skip = chosen ? `${chosen.setCode} · ${chosen.collectorNumber}` : null;
  return [...new Set(cards.map((c) => `${c.setCode} · ${c.collectorNumber}`))].filter((k) => k !== skip);
}
