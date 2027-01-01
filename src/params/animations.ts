// ⭐v6.784 /admin/animations 與 /admin/Animations 都認得（Windows 不分大小寫，不能開兩個資料夾）
export const match = (v: string): boolean => /^animations$/i.test(v);
