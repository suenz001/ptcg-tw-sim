// v6.772 公布欄備註裡的「來源：網址」：拆成文字＋小連結。只認得下列網站；其他網址照舊當文字顯示（投稿是玩家寫的，不讓陌生網址變成可以點的連結）。
const HOSTS = ['pokekameshi.com', 'x.com', 'twitter.com', 'pokemon-card.com', 'limitlesstcg.com'];
export function splitNoteSource(notes: string): { text: string; url: string } {
  const m = /[，,。\s]*[（(]?來源[：:]\s*(https:\/\/[\x21-\x7e]+?)[。，、；,;）]*\s*$/.exec(notes);
  if (!m) return { text: notes, url: '' };
  try {
    let s = m[1]; while (s.endsWith(')') && s.split(')').length > s.split('(').length) s = s.slice(0, -1);   // 半形括號包住整句 ⇒ 多出來的「)」不是網址
    const u = new URL(s);
    if (!u.username && !u.port && HOSTS.some((h) => u.hostname === h || u.hostname.endsWith('.' + h))) return { text: notes.slice(0, m.index).trim(), url: u.href };
  } catch { /* 不是合法網址 ⇒ 原樣 */ }
  return { text: notes, url: '' };
}
