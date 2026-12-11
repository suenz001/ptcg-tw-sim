// ⭐v6.716 沒有自己設定網頁標題的頁面，換頁時由版面統一設定 document.title（唯一一份）。
//
// 為什麼：卡牌資料庫、卡片頁、牌組公布欄、好友頁各自用 <svelte:head><title>；首頁、牌組構築、對戰、錦標賽沒有 ⇒
//   從別頁用站內連結切過來時，瀏覽器分頁還停在上一頁的標題（站外審查 2026-12-11 回報）。
//   第一次直接打開網址時，靜態殼的 <title> 由 scripts/seo-prerender-meta.mjs 改寫；這裡的字串與它一致
//   （test-v6716 逐字比對），所以第一次打開與站內換頁看到的標題相同。
// ⚠ 不用 <svelte:head><title>：首頁是預先產生的頁面，多一個 <title> 會跟 app.html 的那個重複，seo 腳本的逐字取代也會對不上。

/** 路徑（已去掉 base、去掉結尾斜線；首頁是 ''）→ 標題。只列「頁面自己沒設定標題」的路由。 */
export const ROUTE_TITLES: Readonly<Record<string, string>> = {
  '': 'PTCG 實體賽事演練 — 寶可夢集換式卡牌對戰模擬器 | Pokémon TCG Simulator',
  '/decks': '牌組構築 — PTCG 實體賽事演練｜線上組牌與測試',
  '/tournament': '錦標賽 — PTCG 實體賽事演練｜線上單敗淘汰／瑞士制賽事',
  '/game': '對戰 — PTCG 實體賽事演練',
};

/** 換頁後要設定的標題；不在表上（頁面自己管標題）⇒ null，不要動。 */
export function routeTitleFor(pathname: string, basePath: string): string | null {
  let p = String(pathname || '');
  if (basePath && p.startsWith(basePath)) p = p.slice(basePath.length);
  p = p.replace(/\/index\.html$/, '').replace(/\.html$/, '').replace(/\/+$/, '');
  return Object.prototype.hasOwnProperty.call(ROUTE_TITLES, p) ? ROUTE_TITLES[p] : null;
}

/** ⭐v6.717 頁內確認視窗由頁面自己掛的路由：對戰頁 /game，以及錦標賽 /tournament（它就是 <GamePage tournamentMode />）；
 *  其餘由 +layout 掛一份。兩者互斥 ⇒ 同時只有一份（審查 P2：漏掉 /tournament 會疊兩個視窗）。 */
export function isBattleDialogHostedByPage(pathname: string, basePath: string): boolean {
  let p = String(pathname || '');
  if (basePath && p.startsWith(basePath)) p = p.slice(basePath.length);
  p = p.replace(/\.html$/, '').replace(/\/+$/, '');
  return p === '/game' || p.startsWith('/game/') || p === '/tournament' || p.startsWith('/tournament/');
}
