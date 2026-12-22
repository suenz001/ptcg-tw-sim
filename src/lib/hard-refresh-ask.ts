/**
 * ⭐v6.751（玩家建議）每一頁都能按的「更新版本」：先問一次再清快取重新載入。
 *   入口三個：網頁版頂端列的版本號、手機帳號選單、首頁版本號旁邊 —— 都走這一支（實際動作唯一一份在 hard-refresh.ts）。
 */
import { get } from 'svelte/store';
import { uiConfirm } from '$lib/game/battle-dialog';
import { accountPage } from '$lib/account/account-store';
import { hardRefreshNow } from '$lib/hard-refresh';

let busy = false;
export async function askHardRefresh(): Promise<void> {
  if (busy) return;
  const reg = get(accountPage), unsaved = reg?.unsaved ?? 0;
  const inRoom = reg?.navBlocked === true;   // 在房間等待室或對戰裡
  const ok = await uiConfirm('將清除本網站的快取並重新載入這一頁，取得最新版本。\n\n✅ 牌組與帳號資料會保留\n❌ 本網站暫存的版本 / 對戰程式 / 圖檔會清除並且更新'
    + (unsaved > 0 ? `\n\n⚠️ 有 ${unsaved} 個牌組還沒存檔，建議先存檔再更新。` : '') + (inRoom ? '\n\n⚠️ 目前在房間裡，對手會等待；更新後請在線上對戰大廳按「回到房間」。' : '') + '\n\n確定要更新嗎？', { title: '更新版本', okText: '清除並重新載入' });
  if (!ok || busy) return;   // ⭐v6.717 頁內視窗不凍結頁面 ⇒ 確定時再檢查一次
  busy = true;
  // 對戰頁：帶上 mode=online ⇒ 重新載入後直接停在線上大廳（那裡有「回到房間」），不是停在選單
  if (inRoom && /\/game\/?$/.test(location.pathname)) { const u = new URL(location.href); u.searchParams.set('mode', 'online'); history.replaceState(history.state, '', u); }
  try { await hardRefreshNow(); } finally { setTimeout(() => { busy = false; }, 5000); }
}
