/**
 * v2.88 戰鬥 log 著色 tokenizer
 *
 * 目的：把單行 message 切成多個 segment，每段帶 class，UI 端 render 為
 *      <span class={cls}>{text}</span> 達成不同類別不同顏色 / 粗體效果。
 *
 * 設計：
 *   - 純 render-side：不動 LogEntry / addLog API，不需修改任何 effects.ts
 *     的 1000+ call sites
 *   - 偵測順序：bracket -> ko/prize -> damage/heal -> status -> evolve -> coin
 *     -> secondary（次要動作不要遮蔽主要訊息）
 *   - lineClass(message)：判斷整行類別（如「回合結束，換 X 行動」整行套
 *     turn-marker 樣式，作為視覺分隔器）
 *
 * v3.02 擴充：在 RULES tokenize 完成後，再對 cls === '' 的純文字 token
 *      做卡名子掃描 — 把卡片名稱拆成 cls='log-card-link' 可點 token，
 *      UI 端 render 成 <button> 開啟 zoom modal。
 */

export interface LogToken {
  cls: string;  // CSS class name；空字串 = 預設 .log-line 顏色；'log-card-link' = 可點按鈕
  text: string;
  /**
   * v4.934：marker-encoded instance id。若有值，UI 端 render log-card-link 按鈕時
   * 用此 iid 直接定位 inst（取代/補強舊 sourceIid hint + 場上同名 fallback）。
   * 產生方式：addLog 訊息內嵌 \uE100<iid>\uE101<displayName>\uE102 marker（PUA chars），
   * tokenizer 第一輪掃描即將 marker 解出此欄；無 marker 的 log 此欄為 undefined。
   */
  iid?: string;
}

interface PatternRule {
  re: RegExp;
  cls: string;
}

// -- 偵測規則（順序很重要：愈具體的規則放前面）-----------------------------
//
// 取捨：每個 pattern 都用 global、且只匹配字面詞素，避免吃到上下文。
// 例如「擊倒」單獨用，但「被擊倒」優先匹配（更精確）。
// ⭐v6.571 「不是真的昏厥」的說法（否定、可能性、條件）：不上紅色，也不讓整行變紅（lineClass）
const LOG_FAINT_NEGATED = /(?:避免|不會|防止|不算|沒有寶可夢|沒有可|已|不|未|非|可|才判定|即將)昏厥/g;
const RULES: PatternRule[] = [
  // 招式 / 特性 / 重點短語：【XX】
  { re: /【[^】]+】/g, cls: 'log-bracket' },
  // 昏厥（⭐v6.571 站長裁定：對戰紀錄統一用官方卡面用詞「昏厥」，取代「擊倒／KO」）：X 昏厥！／因中毒傷害昏厥／也昏厥…
  //   ⚠ 「避免昏厥／不會昏厥／防止昏厥／不算昏厥／沒有寶可夢昏厥／已昏厥」這些不是「現在有寶可夢昏厥」⇒ 不上紅色。
  //   舊字樣（被擊倒／擊倒！／KO）保留：舊對局的回放、錦標賽戰報裡存的是舊文字。
  //   ⚠⚠ 不用 regex lookbehind（`(?<!…)`）：Safari 16.3 以下（iOS 15 的 iPhone 6s／7／SE 一代）不支援，esbuild 也不會轉換，
  //     放在模組頂層會讓整個對戰頁載入失敗（v6.571 審查 P1）。改用「否定前綴先吃掉」：tokenizer 挑最早出現的匹配，
  //     否定前綴一定比「昏厥」早出現 ⇒ 整段變成 cls '' 的一般文字（之後照常做卡名掃描）。
  { re: LOG_FAINT_NEGATED, cls: '' },
  { re: /昏厥[了]?[!！]?|被擊倒[!！]?|擊倒[!！]|KO/g, cls: 'log-ko' },
  // 獎賞卡：+N 張獎賞卡 / 取得 N 張獎賞卡
  { re: /\+\d+\s*張獎賞卡|(?:多)?獲得\s*\d+\s*張獎賞卡|取得\s*\d+\s*張獎賞卡|取走\s*\d+\s*張獎賞卡/g, cls: 'log-prize' },
  // 傷害數字：N 點傷害 / +N 傷害 / 造成 N 點 / -N 傷害
  { re: /[+\-]?\d+\s*點傷害|造成\s*\d+\s*點(?:傷害)?|[+\-]\d+\s*傷害/g, cls: 'log-damage' },
  // 回血：回 N HP / 恢復 N HP
  { re: /回\s*\d+\s*HP|恢復\s*\d+\s*HP|回復\s*\d+\s*HP/g, cls: 'log-heal' },
  // 狀態異常
  { re: /中毒|灼傷|麻痺|睡眠|混亂/g, cls: 'log-status' },
  // 進化
  { re: /進化成|進化為|進化到/g, cls: 'log-evolve' },
  // 擲硬幣 / 結果
  { re: /擲硬幣|正面|反面/g, cls: 'log-coin' },
  // 次要動作（淡化）：抽 N 張 / 重洗 / 搜尋牌庫 / 從牌庫剩 N 張
  { re: /抽\s*\d+\s*張|重洗(?:牌庫)?|搜尋牌庫|從牌庫剩\s*\d+\s*張|牌庫剩\s*\d+\s*張/g, cls: 'log-secondary' },
];

interface Match {
  pos: number;
  len: number;
  cls: string;
  text: string;
}

/**
 * 把 message 切成 token 陣列。
 * 演算法：每輪掃描所有 RULES，挑「位置最早 + 長度最長」的 match 作為下一個 token；
 *         match 之前的純文字也成為一個 token（cls=''）。
 *
 * v3.02：可選參數 cardNamesByLength — 卡名清單（必須由長到短排序）。若有給，
 *        在主 RULES 跑完後再對 cls === '' 的純文字 token 做第二輪卡名掃描，
 *        匹配到的卡名拆成 cls='log-card-link' token，UI 端 render 為按鈕。
 *        - 必須由長到短排序：避免「搗蛋小妖」遮蔽到「瑪俐的搗蛋小妖」
 *        - 名稱長度 < 2 字一律忽略，避免吃到「水」「火」這類短匹配
 *        - 已是 bracket / damage / status 等 token 不再拆（卡名不會在【】內）
 */
// v4.934：marker chars（PUA = Private Use Area，肉眼看不到、無 glyph、不撞既有字元）
const MARKER_START = '\uE100';
const MARKER_SEP   = '\uE101';
const MARKER_END   = '\uE102';
// 全域 regex：捕獲 iid（group 1）+ displayName（group 2）。iid/name 內不含 marker 字元。
const MARKER_RE = /\uE100([^\uE100\uE101\uE102]+)\uE101([^\uE100\uE101\uE102]+)\uE102/g;

/**
 * v4.934：先把 marker 取出（高優先級），再對 marker 間純文字跑既有 RULES + cardNamesByLength 流程。
 * marker 命中 → cls='log-card-link', iid=<marker iid>, text=<displayName>。
 */
function tokenizeWithMarkers(msg: string, cardNamesByLength?: string[], playerNames?: readonly (string | null | undefined)[]): LogToken[] {
  // 找出所有 marker 位置
  const markerHits: { start: number; end: number; iid: string; name: string }[] = [];
  MARKER_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = MARKER_RE.exec(msg)) !== null) {
    markerHits.push({ start: m.index, end: m.index + m[0].length, iid: m[1], name: m[2] });
  }
  if (markerHits.length === 0) {
    // 無 marker → 純走舊路徑
    return tokenizeRules(msg, cardNamesByLength, playerNames);
  }
  // 有 marker → 切段：marker 前/後純文字走 RULES，marker 本身直接吐成 log-card-link token
  const out: LogToken[] = [];
  let cur = 0;
  for (const h of markerHits) {
    if (h.start > cur) {
      out.push(...tokenizeRules(msg.slice(cur, h.start), cardNamesByLength, playerNames));
    }
    out.push({ cls: 'log-card-link', text: h.name, iid: h.iid });
    cur = h.end;
  }
  if (cur < msg.length) {
    out.push(...tokenizeRules(msg.slice(cur), cardNamesByLength, playerNames));
  }
  return out;
}

/**
 * v4.934 重構：原 tokenizeLogMessage 主體拆出為 tokenizeRules（不處理 marker，只走 RULES + cardName scan）。
 * tokenizeLogMessage 改 wrapper：先 marker 掃描，再 fallback 到此 fn 處理純文字段。
 */
/**
 * ⭐v6.569 playerNames：雙方玩家的暱稱（站長回報：暱稱取成寶可夢的名字，對戰紀錄裡的玩家名稱也變成可點的卡片連結）。
 *   卡名子掃描時，玩家暱稱出現的位置**不拆成卡片連結**（見 splitCardNames）；比較長的卡名（例：暱稱「噴火龍」、卡名「噴火龍ex」）照樣是連結。
 *   ⚠ 只影響「純文字卡名掃描」：addLog 用 marker 明確標記的卡片（帶 iid）一律照樣是連結。
 */
export function tokenizeLogMessage(msg: string, cardNamesByLength?: string[], playerNames?: readonly (string | null | undefined)[]): LogToken[] {
  if (!msg) return [];
  return tokenizeWithMarkers(msg, cardNamesByLength, playerNames);
}

function tokenizeRules(msg: string, cardNamesByLength?: string[], playerNames?: readonly (string | null | undefined)[]): LogToken[] {
  if (!msg) return [];
  const tokens: LogToken[] = [];
  let cursor = 0;
  while (cursor < msg.length) {
    // 對每個 rule 找下一個 match（>= cursor）
    const matches: Match[] = [];
    for (const rule of RULES) {
      rule.re.lastIndex = cursor;
      const m = rule.re.exec(msg);
      if (m && m.index >= cursor) {
        matches.push({ pos: m.index, len: m[0].length, cls: rule.cls, text: m[0] });
      }
    }
    if (matches.length === 0) {
      tokens.push({ cls: '', text: msg.slice(cursor) });
      break;
    }
    // 挑最早出現的；同位置選最長
    matches.sort((a, b) => a.pos - b.pos || b.len - a.len);
    const next = matches[0];
    if (next.pos > cursor) {
      tokens.push({ cls: '', text: msg.slice(cursor, next.pos) });
    }
    tokens.push({ cls: next.cls, text: next.text });
    cursor = next.pos + next.len;
  }

  // v3.02：卡名子掃描 — 只對 cls === '' 的純文字 token 做 longest-match-first
  if (cardNamesByLength && cardNamesByLength.length > 0) {
    // ⭐v6.570（站長裁定）：暱稱與某張卡名**一字不差**時不保護（退回舊行為：照樣是卡片連結）——
    //   紀錄裡大部分卡名是純文字，分不出那一處是人還是卡；寧可玩家名稱也能點，也不要讓那張卡點不開。
    const cardSet = cardNameSetOf(cardNamesByLength);
    const protect = logProtectedNames(playerNames).filter((n) => !cardSet.has(n));
    return tokens.flatMap(tok => tok.cls === ''
      ? splitCardNames(tok.text, cardNamesByLength, protect)
      : [tok]);
  }
  return tokens;
}

/**
 * 對純文字做卡名 longest-match-first 掃描，把命中的卡名抽成 cls='log-card-link' token。
 * 必須由長到短排序：避免「瑪俐的搗蛋小妖」被切成「瑪俐的」+「搗蛋小妖」link。
 * 名稱長度 < 2 字一律忽略。
 */
// ⭐v6.570 卡名清單 → Set（同一份陣列只建一次；清單是 $derived 產生的同一個物件，每行 log 共用）
const _cardSetCache = new WeakMap<readonly string[], Set<string>>();
function cardNameSetOf(cardNamesByLength: readonly string[]): Set<string> {
  let set = _cardSetCache.get(cardNamesByLength);
  if (!set) { set = new Set(cardNamesByLength); _cardSetCache.set(cardNamesByLength, set); }
  return set;
}

/** ⭐v6.569 要保護（不拆成卡片連結）的玩家暱稱：去空白、去重，只收 2 字以上（卡名掃描本來就忽略 1 字，1 字暱稱不可能整個被當成卡名）。 */
export function logProtectedNames(playerNames?: readonly (string | null | undefined)[]): string[] {
  const out: string[] = [];
  for (const n of playerNames ?? []) {
    const t = typeof n === 'string' ? n.trim() : '';
    if (t.length >= 2 && !out.includes(t)) out.push(t);
  }
  return out;
}

function splitCardNames(text: string, cardNamesByLength: string[], protect: readonly string[] = []): LogToken[] {
  if (!text) return [];
  const out: LogToken[] = [];
  let cursor = 0;
  while (cursor < text.length) {
    let hitName: string | null = null;
    let hitPos = -1;
    let hitIsPlayer = false;
    // ⭐v6.569 玩家暱稱也參加「最早出現、同位置取最長」的比賽；**同長度時暱稱優先**（那個位置寫的是玩家，不是卡）。
    //   暱稱贏了 ⇒ 那一段當純文字輸出，而且不會再從暱稱中間切出卡名（例：暱稱「我的噴火龍」不會把「噴火龍」拆成連結）。
    for (const name of protect) {
      const idx = text.indexOf(name, cursor);
      if (idx < 0) continue;
      if (hitPos < 0 || idx < hitPos || (idx === hitPos && name.length > (hitName?.length ?? 0))) {
        hitPos = idx;
        hitName = name;
        hitIsPlayer = true;
      }
    }
    // 對每個卡名找最早出現位置（已長到短排序，相同位置時長者優先）
    for (const name of cardNamesByLength) {
      if (name.length < 2) continue;  // 過短卡名（極少見，保險過濾）
      const idx = text.indexOf(name, cursor);
      if (idx < 0) continue;
      if (hitPos < 0 || idx < hitPos || (idx === hitPos && name.length > (hitName?.length ?? 0))) {
        hitPos = idx;
        hitName = name;
        hitIsPlayer = false;
      }
    }
    if (!hitName || hitPos < 0) {
      out.push({ cls: '', text: text.slice(cursor) });
      break;
    }
    if (hitPos > cursor) {
      out.push({ cls: '', text: text.slice(cursor, hitPos) });
    }
    out.push(hitIsPlayer ? { cls: '', text: hitName } : { cls: 'log-card-link', text: hitName });
    cursor = hitPos + hitName.length;
  }
  return out;
}

/**
 * 整行 class — 用於回合分隔器、勝利訊息等需要整行加底色 / 邊框的訊息。
 * 回傳 '' 表示套用預設 .log-line。
 */
export function lineClass(msg: string): string {
  if (!msg) return '';
  // 回合結束 / 換 X 行動 -> turn-marker（醒目的橫向分隔）
  if (/^回合結束/.test(msg) || /換.*行動。?$/.test(msg)) return 'log-turn-marker';
  // 勝負揭曉
  if (/獲得勝利|取得所有獎賞卡|沒有可上場的寶可夢|遊戲結束/.test(msg)) return 'log-victory';
  // ⭐v6.571（站長：「讓『昏厥』那行變紅」）：真的有寶可夢昏厥的那一行整行標紅（否定說法先拿掉再判斷）
  //   ⚠ 白名單：只認「真的昏厥了」的寫法（昏厥後面接 ！，（ 等標點）；「昏厥時／昏厥後／…昏厥 → +N」這類條件、預告、說明句不標整行（審查 P2）
  if (/昏厥[了]?[！!，,（(]|被擊倒|擊倒[!！]/.test(msg.replace(LOG_FAINT_NEGATED, ''))) return 'log-ko-line';
  return '';
}
