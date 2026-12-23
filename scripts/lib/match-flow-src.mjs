// ⭐v6.753 配對流程身分的中央判準（server_admin_patch.js 的 v224-match-flow）：v185、v191 兩個區塊都呼叫它，
//   把區塊單獨抽出來實跑的守衛要一起帶上。舊版沒有這一段 ⇒ 空字串（HEAD-FAIL 照跑）。
export function flowSrc(src) {
  const a = src.indexOf('// >>> v224-match-flow'), b = src.indexOf('// <<< v224-match-flow');
  return a >= 0 && b > a ? src.slice(a, b) + '\n' : '';
}
/** 對戰頁「登入狀態太慢、放棄接手」之後補送的取消：抽 rkResumeHandoff 的第一行實跑，送出的內容寫進 sent。 */
export function takeRankedHandoffSrc(page) {
  const line = page.split('\n').find((l) => l.trim().startsWith('if (rkLateC'));
  return (sent) => new Function('sent', `let rkLateCid = 'late-9', rkLateCancel = true; const cmEntryUrl = false, uid = 'u1', newMatchFlow = (cid) => ({ cid }), casualMatchLeave = (o) => { sent.push(o); }; ${line}`)(sent);
}
