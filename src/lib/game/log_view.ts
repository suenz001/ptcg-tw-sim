/**
 * ⭐v6.758 對戰紀錄「時間軸」排版（站長 2026-12-24 選 A 版）。純顯示：輸入原始 log，輸出每一行要怎麼畫。
 *   ・一筆 log 對應一列（保留原本的索引：回放定位、「這一步新增」、捲動位置都靠它）；操作提示那種沒有內容的列標成 skip。
 *   ・turn＝回合標題；head＝動作（使用某張卡、附加能量、使用招式…）；res＝那個動作的結果，縮排在下面。
 *   ・用詞先經過 officialWording；同一句只算一次（快取）。
 */
import { officialWording, type WordingNames } from './log_wording';

export interface LogViewEntry { turn?: number; playerIndex: 0 | 1 | null; message: string; privateMessage?: string; timestamp?: number }
export interface LogViewRow {
  kind: 'turn' | 'row' | 'skip';
  /** 這一列屬於哪一方（null＝系統／雙方） */
  side: 0 | 1 | null;
  /** 寶可夢檢查（回合之間） */
  check: boolean;
  turn: number;
  /** 回合標題的玩家；動作不是這回合的玩家做的 ⇒ 顯示是誰 */
  who: string;
  head: string;
  res: string[];
  priv: boolean;
  tone: '' | 'win' | 'warn';
}
export interface LogViewNames extends WordingNames {
  /** 名字 → 種類：item＝物品與支援者、card＝其他卡、ability、attack（同名時照這個順序取） */
  kinds: ReadonlyMap<string, 'item' | 'card' | 'ability' | 'attack'>;
}
interface CardLike { name?: string; supertype?: string; subtype?: string; attacks?: { name?: string }[]; abilities?: { name?: string }[] }

export function buildLogNames(cards: Iterable<CardLike>): Omit<LogViewNames, 'players'> {
  const kinds = new Map<string, 'item' | 'card' | 'ability' | 'attack'>(), names = new Set<string>(), later: [string, 'ability' | 'attack'][] = [];
  for (const c of cards) {
    if (!c?.name) continue;
    if (!names.has(c.name)) { names.add(c.name); kinds.set(c.name, c.supertype === 'Trainer' && (c.subtype === 'Item' || c.subtype === 'Supporter') ? 'item' : 'card'); }
    for (const a of c.abilities ?? []) if (a?.name) later.push([a.name, 'ability']);
    for (const a of c.attacks ?? []) if (a?.name) later.push([a.name, 'attack']);
  }
  for (const [n, k] of later) if (!kinds.has(n)) kinds.set(n, k);
  return { cards: [...names].sort((a, b) => b.length - a.length), moves: new Set(kinds.keys()), kinds };
}

const CHECK_RE = /^(?:中毒|灼傷|灼傷判定|睡眠判定|寶可夢檢查|好眠)(?:（[^）]*）)?[：:]|的麻痺解除|^[^：:]+[：:](?:正面|反面)，(?:醒來|仍在睡眠)/;
const TURN_RE = /^回合結束，換 (.+) 行動。?$/, FIRST_RE = /^Setup 完成！(.+) 先手行動中。?$/;
const HIDE_RE = /^（(?:繼續選擇下一步|選擇已套用)）$|重洗為 \d+ 張牌庫$| audit[:：]/;
/** 只是在請玩家操作、沒有結果的句子（已改成官方用詞之後判斷）。有傷害數字或已經寫出選了什麼的不算。 */
export function isPrompt(t: string): boolean {
  if (/選擇跳過/.test(t)) return false;
  if (/^將 \d+ 個傷害指示物自由分配/.test(t)) return true;
  if (/(?:造成|受到) ?\S* ?點傷害/.test(t.replace(/（[^）]*）/g, '')) || /未選擇|沒有|無法|不選擇|：|「是」|「否」|選擇了|已選擇|選擇擇|選擇的|選擇中|不合法|取消|作為/.test(t.replace(/，請選擇.*$/, ''))) return false;
  return /^(?:請|再|先|接著|可以?)*(?:從[^，]{1,24}?)?(?:逐張|依序)?(?:搜尋牌庫，)?(?:請)?(?:搜尋|點選|選擇)/.test(t) || /，請(?:選擇|點選|逐)/.test(t) || /^可選擇/.test(t);
}
const strip = (s: string) => s.replace(/\uE100[^\uE101]*\uE101([^\uE102]*)\uE102/g, '$1');
const TAIL_RE = /[！!]+$/;

function headOf(label: string, names: LogViewNames): string {
  const k = names.kinds.get(strip(label));
  if (k === 'item') return `使用 ${label}`;
  if (k === 'ability') return `特性「${label}」`;
  if (k === 'attack') return `招式「${label}」`;
  return label;
}
/** 「A，並重洗牌庫」「A，抽出 N 張卡」拆成兩個結果。 */
function splitRes(t: string): string[] {
  const m = /^(.+?)，(?:並)?((?:重洗牌庫|抽出 \d+ 張卡|各抽出 \d+ 張卡)(?:（[^）]*）)?)$/.exec(t);
  return m ? [m[1], m[2]] : t ? [t] : [];
}

export function buildLogView(log: readonly LogViewEntry[], viewer: 0 | 1 | null, names: LogViewNames, cache?: Map<string, string>): LogViewRow[] {
  const say = (raw: string) => { const c = cache?.get(raw); if (c !== undefined) return c; const v = officialWording(raw, names); cache?.set(raw, v); return v; };
  const P = names.players, out: LogViewRow[] = [];
  let owner: 0 | 1 | null = null, turn = 0, open = false, check = false, labels = new Set<string>(), groupSide: 0 | 1 | null = null, kos: LogViewRow[] = [], firstBody = '', lastPrize: LogViewRow | null = null, aim: LogViewRow | null = null;
  let inAttack = false, pre: { row: LogViewRow; label: string }[] = [];   // pre：招式那一行之前、同一次招式先寫出來的效果
  // 只記招式與特性：結果裡提到的卡（「將「裁判」加入手牌」）之後真的使用時是另一個動作
  const learn = (t: string) => { for (const m of t.matchAll(/「([^」]+)」/g)) { const k = names.kinds.get(m[1]); if (k === 'ability' || k === 'attack') labels.add(m[1]); } };
  const sameUse = (s: string) => s.replace(/最多 \d+/g, '最多');   // 備戰區剩一格時「最多 2 隻」會變成「最多 1 隻」
  const noCount = (s: string) => s.replace(/，(?!多)(?:[^，\s]+? ?)?獲得 \d+ 張獎賞卡$/, '');
  const byLen: (0 | 1)[] = (P[1] ?? '').length > (P[0] ?? '').length ? [1, 0] : [0, 1];   // 一個暱稱是另一個的開頭 ⇒ 先比長的
  for (const [n, e] of log.entries()) {
    const priv = !!(e.privateMessage && viewer !== null && e.playerIndex === viewer);
    const raw = String((priv ? e.privateMessage : e.message) ?? '');
    const row: LogViewRow = { kind: 'row', side: e.playerIndex ?? null, check: false, turn, who: '', head: '', res: [], priv, tone: '' };
    out.push(row);
    const tm = TURN_RE.exec(raw) ?? FIRST_RE.exec(raw);
    if (tm) {
      const i = P.indexOf(tm[1]);
      const next = P[0] === P[1] ? log.slice(n + 1, n + 12).find((x) => x.playerIndex !== null)?.playerIndex : undefined;   // 雙方同名 ⇒ 看接下來是誰在動作
      owner = i < 0 ? null : P[0] !== P[1] ? (i as 0 | 1) : next ?? (owner === null ? 0 : owner === 0 ? 1 : 0);
      turn = e.turn ?? turn; row.kind = 'turn'; row.turn = turn; row.who = tm[1]; row.side = owner; open = false; check = false; kos = []; firstBody = ''; lastPrize = aim = null; inAttack = false; pre = []; continue;
    }
    if (HIDE_RE.test(raw)) { row.kind = 'skip'; continue; }
    let t = say(raw);
    const td = /^將 (.+?) 的 (.+ 丟棄)$/.exec(t);
    if (td && P.includes(td[1])) { const x = owner !== null && P[owner] === td[1] ? td[2].replace(/^(.+) 丟棄$/, '丟棄 $1') : t; if (open) { row.res = [x]; row.check = check; } else row.head = x; continue; }
    if (/^⚠/.test(raw)) { row.tone = 'warn'; row.head = t; continue; }
    if (/獲勝$|獲勝！?$|獲得勝利/.test(t) && !/擲硬幣/.test(t)) { row.tone = 'win'; row.head = t; open = false; continue; }
    if (e.playerIndex === null && CHECK_RE.test(strip(t))) {
      if (!check) { check = true; row.head = '寶可夢檢查'; }
      row.check = true; row.side = owner; row.res = [t]; open = true; labels = new Set(); groupSide = null; inAttack = false; pre = []; continue;
    }
    const sm = /^使用競技場效果：(.+)$/.exec(t);
    if (sm) t = `${e.playerIndex !== null ? P[e.playerIndex] + ' ' : ''}使用競技場 ${sm[1]}`;
    // 開頭是玩家名字 ⇒ 他做的一個動作
    let actor: 0 | 1 | null = null;
    const own = e.playerIndex !== null ? P[e.playerIndex] : '';
    if (own && t.startsWith(own + ' ')) actor = e.playerIndex;
    else if (e.playerIndex === null) {
      // 暱稱剛好是卡名：「喵喵ex 昏厥」說的是卡，不是玩家
      for (const i of byLen) if (P[i] && t.startsWith(P[i] + ' ') && !(names.kinds.has(P[i]) && /^(?:昏厥|受到|因|在|身上|與)/.test(t.slice(P[i].length + 1)))) { actor = i; break; }
    }
    if (actor !== null) {
      t = t.slice(P[actor].length + 1).replace(/^的 /, '').replace(TAIL_RE, '');
      row.side = actor;
      if (/^獲得.*獎賞卡/.test(t)) {
        // 昏厥那一列先寫了「獲得 N 張獎賞卡」，這一列才是真的拿到的張數 ⇒ 不重複
        for (const k of kos) { k.res = k.res.map(noCount); k.head = noCount(k.head); }
        kos = [];
        lastPrize = row;
        if (open || check) { row.res = [t]; row.check = check; if (check || owner !== actor) row.who = P[actor]; } else row.head = t;
      } else if (isPrompt(t)) { row.kind = 'skip'; continue; } else {
        aim = null;
        const dm = /^(.*?使用招式「[^」]*」(?:（[^）]*）)?)，(造成 .+)$/.exec(t);
        row.head = dm ? dm[1] : t; if (dm) row.res = [dm[2].replace(/！(?=【)/, '')];
        open = true; check = false; labels = new Set(); learn(t); groupSide = actor;
        const u = /^使用(?:競技場)? (.+)$/.exec(t); if (u) labels.add(strip(u[1]));
        const at = /使用招式「([^」]*)」/.exec(row.head); inAttack = !!at;
        if (at && pre.length) {
          // 引擎先寫效果、再寫「使用招式」⇒ 把招式標題移到最前面，效果都算這個招式的結果
          const top = pre[0].row, head = row.head;
          for (const x of pre) { labels.add(x.label); if (x.label !== at[1]) x.row.res = x.row.res.map((y) => `「${x.label}」：${y}`); x.row.head = ''; if (!x.row.res.length) x.row.kind = 'skip'; }
          top.kind = 'row'; top.head = head; top.side = actor; top.who = owner !== actor ? P[actor] : ''; row.head = ''; if (!row.res.length) row.kind = 'skip';
          pre = []; continue;
        }
        pre = [];
      }
      if (row.head && owner !== actor) row.who = P[actor];
      continue;
    }
    const lm = /^([^：，。（）]{1,40})：\s*(.*)$/s.exec(t);
    let label = lm ? strip(lm[1]).replace(/^「|」$/g, '').trim() : '';
    let body = lm ? lm[2] : t;
    const auto = lm ? /^使用特性「([^」]+)」，?(.*)$/.exec(body) : null;   // 「喵喵ex：使用特性「…」，從牌庫…」
    if (auto && lm) { row.head = `${lm[1]} 使用特性「${auto[1]}」`; body = auto[2]; labels = new Set([auto[1], label]); open = true; check = false; inAttack = false; pre = []; groupSide = e.playerIndex; if (owner !== null && e.playerIndex !== null && e.playerIndex !== owner) row.who = P[e.playerIndex]; }
    else if (lm) {
      const known = labels.has(label) || [...labels].some((x) => label.endsWith(' ' + x) || label === `「${x}」`);
      const move = names.moves.has(label) || names.moves.has(label.split(' ').pop() ?? '') || names.moves.has(label.replace(/（[^）]*）$/, ''));
      // 同一張物品連用兩次：第一句一模一樣又出現 ⇒ 是新的一次
      const again = known && open && firstBody !== '' && sameUse(body) === sameUse(firstBody) && names.kinds.get(label) === 'item';
      if (known && open && !again) { /* 同一個動作 */ }
      else if (move && inAttack && open && names.kinds.get(label) !== 'item' && names.kinds.get(label) !== 'attack' && !isPrompt(body)) { body = `「${label}」：${body}`; }
      else if (move) {
        const attach = names.kinds.get(label) === 'card' && isPrompt(body);   // 道具：下一列才是「將 X 附於 Y」
        if (attach) { row.kind = 'skip'; continue; }
        const passive = /^「/.test(lm[1]);   // 「○○」：＝持續中的效果，不是這時候使用
        row.head = passive ? `「${label}」` : headOf(names.moves.has(label) ? lm[1].replace(/^「|」$/g, '') : label.split(' ').length > 1 && names.moves.has(label.split(' ').pop()!) ? label.split(' ').pop()! : lm[1], names);
        labels = new Set([label, label.split(' ').pop() ?? label]); open = true; check = false; groupSide = e.playerIndex; inAttack = false;
        firstBody = !passive && names.kinds.get(label) === 'item' ? body : '';
        if (passive || names.kinds.get(label) !== 'item') pre.push({ row, label }); else pre = [];
        if (owner !== null && e.playerIndex !== null && e.playerIndex !== owner) row.who = P[e.playerIndex];
      } else body = t;
    } else if (/ 附於 /.test(strip(t)) && names.kinds.has(strip(t).split(' 附於 ')[0])) {
      row.head = `將 ${t}`; labels = new Set(); open = true; check = false; inAttack = false; pre = []; groupSide = e.playerIndex; body = '';
    } else if (e.playerIndex !== null && groupSide !== null && e.playerIndex !== groupSide && owner !== e.playerIndex) { row.who = P[e.playerIndex]; }
    body = body.replace(TAIL_RE, '');
    learn(body);
    if (isPrompt(body)) { const v = /^(查看[^，]{2,24}張(?:卡)?)，/.exec(body); body = v ? v[1] : ''; }
    else { const v = /^(查看[^，]{2,24}張(?:卡)?)，.*選擇/.exec(body); if (v) body = v[1]; }
    if (/昏厥，(?!多)(?:[^，\s]+? ?)?獲得 \d+ 張獎賞卡$/.test(body)) {
      // 引擎有時先寫「獲得獎賞卡」（甚至獲勝）才寫昏厥 ⇒ 兩列對調，讀起來才是先昏厥、再獲得；張數只寫一次
      if (lastPrize) {
        const at = out.indexOf(lastPrize), pre = out[out.length - 2];
        body = noCount(body);
        if (at === out.length - 2 || (at === out.length - 3 && pre.tone === 'win')) {
          const a = lastPrize, prize = { ...a };
          Object.assign(a, { ...row, head: '', res: [body], check: prize.check, side: prize.side, priv: false, who: '' }); if (prize.head) { a.head = body; a.res = []; }
          if (pre.tone === 'win') { const win = { ...pre }; Object.assign(pre, prize); Object.assign(row, win); lastPrize = pre; } else { Object.assign(row, prize); lastPrize = row; }
          continue;
        }
        lastPrize = null;
      } else kos.push(row);
    }
    if (/^選擇 .*點傷害$/.test(body)) aim = row; else if (aim && /造成 \d+ 點傷害/.test(body)) { aim.res = []; if (!aim.head) aim.kind = 'skip'; aim = null; }
    if (!open && !row.head) { row.head = body; if (!body) row.kind = 'skip'; else if (owner === null) row.who = ''; continue; }
    row.res = splitRes(body); row.check = check;
    if (!row.head && !row.res.length) row.kind = 'skip';
  }
  // 系統寫的結果（昏厥、反擊…）跟著上面那個動作的顏色
  let side: 0 | 1 | null = null;
  for (const r of out) { if (r.kind === 'turn' || r.head) side = r.side; else if (r.side === null) r.side = side; }
  return out;
}

/** 手機直式：同一個動作的幾列併成一列（key＝第一列的索引，畫面更新時不會整個重建）。 */
export function mergeLogRows(rows: readonly LogViewRow[]): { key: number; row: LogViewRow }[] {
  const out: { key: number; row: LogViewRow }[] = [];
  rows.forEach((r, i) => {
    if (r.kind === 'skip') return;
    const last = out[out.length - 1]?.row;
    if (last && r.kind === 'row' && !r.head && !r.who && last.kind === 'row' && last.check === r.check && !last.tone && !(last.who && !last.head && last.side !== r.side)) { last.res.push(...r.res); last.priv = last.priv || r.priv; }
    else out.push({ key: i, row: { ...r, res: [...r.res] } });
  });
  return out;
}

/** ⭐v6.772 整份紀錄變成純文字（設定裡的「複製對戰紀錄」）。只放雙方都看得到的內容：列要用 viewer＝null 建。 */
export function logPlainText(rows: readonly LogViewRow[]): string {
  const out: string[] = [];
  for (const { row: r } of mergeLogRows(rows)) {
    if (r.kind === 'turn') { out.push('', `第 ${r.turn} 回合　${r.who}`); continue; }
    const who = r.who ? r.who + ' ' : '';
    if (r.head) out.push(who + strip(r.head));
    r.res.forEach((t, i) => out.push('　・' + (!r.head && i === 0 ? who : '') + strip(t)));
  }
  return out.join('\n').trim();
}

/** 單獨一句（回放摘要列）：改用詞、去掉開頭的玩家名字。 */
export function logLineText(message: string, names: WordingNames): string { return strip(officialWording(message, names)); }
