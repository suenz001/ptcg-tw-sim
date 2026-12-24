// 後台版本標示（<title> 與頁首 <h1>）的唯一讀法。v6.759 名稱由「PTCG Oracle Admin」改成「PTCG 後台」⇒ 各守衛不再各寫一份 regex（Rule 38）。
const T = /<title>(?:PTCG Oracle Admin|PTCG 後台) v(\d+)\.(\d+)<\/title>/, H = /<h1>(?:🛠️ PTCG Oracle Admin|PTCG 後台) <span class="small">v(\d+)\.(\d+)<\/span><\/h1>/;
const num = (m) => (m ? Number(m[1]) * 1000 + Number(m[2]) : -1);
/** 兩處一致就回數字（v1.80 ⇒ 1080、v2.00 ⇒ 2000）；缺一處或不一致回 -1。 */
export function adminVersion(html) { const t = num(T.exec(html)), h = num(H.exec(html)); return t === h ? t : -1; }
