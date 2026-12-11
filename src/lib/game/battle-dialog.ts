// ⭐v6.715 對戰頁的確認／提示視窗（取代瀏覽器原生 alert／confirm）——唯一的佇列與判準
//
// 站長 2026-12-11 裁定（「對戰視窗風格盤點」第 4 項）：原生灰框全部換掉。
//   原生 alert／confirm 的問題：樣子由瀏覽器決定、跟任何版面都不搭；手機上會擋住整個畫面；而且會凍結整頁的 JS
//   （錦標賽的輪詢、倒數、聊天在對話框開著時全部停住）。
//
// 用法（呼叫端一律 await；await 之後狀態可能已經變了 ⇒ 呼叫端要重新檢查前提，不可沿用 await 前算好的東西）：
//   if (!(await uiConfirm('確定要…？', { okText: '確定', danger: true }))) return;
//   void uiAlert('…');            // 純告知：不必等玩家按
//
// 行為：
//   ・一次只顯示一則，其餘排隊（先進先出）；完全相同的訊息不重複排隊（alert 共用結果；confirm 重複的請求當成取消）。
//   ・confirm：按「確定」⇒ true；按「取消」、按 Esc、或視窗被清掉 ⇒ false。alert：任何關閉方式都 resolve。
//   ・clearBattleDialogs()：離開對戰頁時呼叫，把還沒回答的全部當成「取消」結束（不會留下永遠 pending 的 Promise）。
//   ・畫面元件只有一份：src/routes/game/BattleDialog.svelte（原生 <dialog> showModal ⇒ 背景不可操作、焦點留在視窗裡）。
import { writable, get } from 'svelte/store';

export type BattleDialogKind = 'alert' | 'confirm';
export interface BattleDialogItem {
  id: number;
  kind: BattleDialogKind;
  message: string;
  title: string;
  okText: string;
  cancelText: string;
  danger: boolean;
}
export interface BattleDialogOptions { title?: string; okText?: string; cancelText?: string; danger?: boolean }

interface Pending { item: BattleDialogItem; resolve: (v: boolean) => void; promise: Promise<boolean> }

let _seq = 0;
let _pending: Pending[] = [];
/** 目前要顯示的那一則（佇列頭）；沒有就是 null。 */
export const battleDialogCurrent = writable<BattleDialogItem | null>(null);

function _publish(): void { battleDialogCurrent.set(_pending.length ? _pending[0].item : null); }

function _push(kind: BattleDialogKind, message: string, opts: BattleDialogOptions = {}): Promise<boolean> {
  const item: BattleDialogItem = {
    id: ++_seq,
    kind,
    message: String(message ?? ''),
    title: opts.title ?? (kind === 'confirm' ? '請確認' : '提示'),
    okText: opts.okText ?? (kind === 'confirm' ? '確定' : '知道了'),
    cancelText: opts.cancelText ?? '取消',
    danger: !!opts.danger,
  };
  // 去重（審查 P3）：原生視窗會凍結頁面、這裡不會 ⇒ 同一則訊息可能短時間連續觸發（連點）。跟佇列裡任何一則完全相同時：
  //   ・alert：共用同一個結果，不排出一長串一樣的視窗；
  //   ・confirm：第二次的請求直接當成「取消」——原生 confirm 下第二次點擊根本不會發生；若共用答案，按一次「確定」會讓
  //     兩個呼叫端都執行（例如投降送兩次），所以只讓第一個呼叫端拿到答案。
  const dup = _pending.find((p) => p.item.kind === item.kind && p.item.message === item.message && p.item.title === item.title
    && p.item.okText === item.okText && p.item.cancelText === item.cancelText && p.item.danger === item.danger);
  if (dup) return kind === 'confirm' ? Promise.resolve(false) : dup.promise;
  let resolve!: (v: boolean) => void;
  const promise = new Promise<boolean>((r) => { resolve = r; });
  _pending.push({ item, resolve, promise });
  _publish();
  return promise;
}

/** 取代 confirm()：確定 ⇒ true；取消／Esc／被清掉 ⇒ false。 */
export function uiConfirm(message: string, opts?: BattleDialogOptions): Promise<boolean> { return _push('confirm', message, opts); }

/** 取代 alert()：關掉後 resolve。 */
export function uiAlert(message: string, opts?: BattleDialogOptions): Promise<void> { return _push('alert', message, opts).then(() => undefined); }

/** 畫面元件回報「這一則的答案」。id 對不上（已經被清掉或已回答）⇒ 忽略（重複點擊不會誤答下一則）。 */
export function settleBattleDialog(id: number, ok: boolean): void {
  const head = _pending[0];
  if (!head || head.item.id !== id) return;
  _pending = _pending.slice(1);
  _publish();
  head.resolve(head.item.kind === 'confirm' ? ok : true);
}

/** 全部當成「取消」結束（離開對戰頁時）。 */
export function clearBattleDialogs(): void {
  const all = _pending;
  _pending = [];
  _publish();
  for (const p of all) p.resolve(p.item.kind === 'confirm' ? false : true);
}

/** 測試用：目前排隊數。 */
export function battleDialogQueueLength(): number { return _pending.length; }
/** 測試用：目前顯示中的那一則。 */
export function battleDialogPeek(): BattleDialogItem | null { return get(battleDialogCurrent); }
