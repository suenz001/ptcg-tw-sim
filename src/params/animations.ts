// ⭐v6.785 後台動畫檢查頁 /admin-animations（大小寫都認得）。
//   ⛔ 不可以放在 /admin/ 底下：正式站 nginx 把 /admin/ 交給舊後台的資料夾，找不到就回首頁外殼，
//     外殼用相對路徑載程式，在兩層網址下會去抓 /admin/_app/… ⇒ 整頁空白（v6.784 實際踩到）。
export const match = (v: string): boolean => /^admin-animations$/i.test(v);
