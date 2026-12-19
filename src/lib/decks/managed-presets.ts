// 管理預組：伺服器使用的純邏輯；不更動玩家匯入器的寬鬆行為。
import type { Card } from '$lib/cards/types';
import type { Deck } from './types';
import { validateDeck } from './validation';
import { isHiddenFromPlayers, resolvePlayerFacingCardId } from '../cards/visibility';

export function parsePresetText(name: string, text: string, pool: Map<string, Card>): Deck {
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) throw new Error('請填寫 1～100 字的牌組名稱');
  if (typeof text !== 'string' || text.length > 20000) throw new Error('牌表文字過長');
  const entries = new Map<string, number>();
  for (const [i, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;
    const exact = line.match(/^(\d+)\s+(.+?)\s+#(\d+)$/);
    const full = exact ? null : line.match(/^(\d+)\s+(.+?)\s+([A-Za-z0-9-]+)\s+(\S+)$/);
    const simple = (exact || full) ? null : line.match(/^(\d+)\s*[x×]?\s+(.+?)$/);
    const count = Number((exact || full || simple)?.[1]);
    if (!Number.isInteger(count) || count < 1 || count > 60) throw new Error(`第 ${i + 1} 行張數或格式錯誤`);
    let cards: Card[];
    if (exact) {
      // ⭐v6.738：下架卡的 id 換成替代卡（與玩家端同一支）；對不到時分清楚是「本站沒有這個 ID」還是「卡名不一樣」
      const id = resolvePlayerFacingCardId(exact[3]);
      const byId = pool.get(id);
      if (!byId) throw new Error(`第 ${i + 1} 行：本站卡庫沒有 #${exact[3]}（可能是本站沒收錄的印刷），請改填本站版本的「卡包 卡號」或卡片 ID`);
      if (byId.name !== exact[2].trim()) throw new Error(`第 ${i + 1} 行：#${exact[3]}${id !== exact[3] ? `（本站對應 #${id}）` : ' '}在本站的卡名是「${byId.name}」，不是「${exact[2].trim()}」`);
      cards = [byId];
    } else if (full) {
      cards = [...pool.values()].filter(c => c.name === full[2].trim() && c.setCode === full[3] && c.collectorNumber === full[4] && !isHiddenFromPlayers(c.id));
      // ⭐v6.738：同一個「卡名＋卡包＋卡號」官網常有好幾個 id（全卡庫 517 組；例：謝米 M2a 012/193 有 3 個、裁判 MC 711/742 有 2 個）。
      //   這些 id 的規則欄位（HP、招式、特性、標記、弱點、撤退…）全部相同，只有 77 組繪師或卡圖不同 ⇒ 對戰上選哪個都一樣：
      //   排除下架卡後固定取數字最小的（非純數字 id 退回字串比較），同一份牌表每次結果相同，不再當成「多個版本」擋下。
      //   站長 2026-12-20 用牌組編輯器匯出的文字貼進 admin 預組匯入時被擋（牌組編輯器的文字匯入本來就接受）。
      const key = (c: Card) => (/^\d+$/.test(c.id) ? [0, Number(c.id), ''] as const : [1, 0, c.id] as const);
      const before = (a: Card, b: Card) => { const x = key(a), y = key(b); return x[0] !== y[0] ? x[0] < y[0] : x[0] === 0 ? x[1] <= y[1] : x[2] <= y[2]; };
      if (cards.length > 1) cards = [cards.reduce((a, b) => (before(a, b) ? a : b))];
    }
    else cards = [...pool.values()].filter(c => c.name === simple![2].trim());
    if (cards.length !== 1) throw new Error(`第 ${i + 1} 行${cards.length ? '有多個版本' : '找不到精確卡片'}，請使用「張數 卡名 #卡片ID」`);
    entries.set(cards[0].id, (entries.get(cards[0].id) || 0) + count);
  }
  const deck: Deck = { id: '', name: name.trim(), entries: [...entries].map(([cardId, count]) => ({ cardId, count })), createdAt: '', updatedAt: '' };
  const result = validateDeck(deck, pool);
  if (!result.legal) throw new Error(result.issues.join('；'));
  return deck;
}

// 以單一文件 CAS 保存整份目錄；初始化與刪除是同一條原子資料鏈。
export function createPresetService(collection: any, seeds: Deck[]) {
  async function read() {
    let doc = await collection.findOne({ _id: 'catalog' });
    if (!doc) {
      try { await collection.updateOne({ _id: 'catalog' }, { $setOnInsert: { revision: 1, decks: seeds.map(d => ({ ...d, deleted: false })) } }, { upsert: true }); }
      catch (e: any) { if (e?.code !== 11000) throw e; }
      doc = await collection.findOne({ _id: 'catalog' });
    }
    if (!doc || !Number.isInteger(doc.revision) || !Array.isArray(doc.decks)) throw new Error('預組目錄尚未就緒');
    return doc;
  }
  async function mutate(input: any, actor: string, parse: () => Deck) {
    const doc = await read();
    if (typeof input?.requestId !== 'string' || !/^[a-zA-Z0-9_-]{8,80}$/.test(input.requestId)) throw new Error('操作識別碼錯誤');
    if (doc.lastRequestId === input.requestId && doc.lastActor === actor) return doc;
    if (input.revision !== doc.revision) throw new Error('目錄已變更，請重新載入');
    const decks = doc.decks.map((d: any) => ({ ...d }));
    if (input.action === 'add') {
      if (decks.length >= 300) throw new Error('預組目錄已達 300 套上限');
      const deck = parse();
      if (decks.some((d: any) => d.id === '__preset_admin_' + input.requestId)) throw new Error('此匯入識別碼已使用，請重新載入');
      if (decks.some((d: any) => d.name === deck.name && !d.deleted)) throw new Error('已有同名預組，請改名或先下架');
      decks.push({ ...deck, id: '__preset_admin_' + input.requestId, deleted: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    } else {
      if (!['delete', 'restore'].includes(input.action)) throw new Error('操作不支援');
      const deck = decks.find((d: any) => d.id === input.id);
      if (!deck) throw new Error('找不到預組');
      if (input.action === 'restore' && decks.some((d: any) => !d.deleted && d.id !== deck.id && d.name === deck.name)) throw new Error('已有同名預組，無法復原');
      deck.deleted = input.action === 'delete';
    }
    const r = await collection.updateOne({ _id: 'catalog', revision: doc.revision }, { $set: { decks, revision: doc.revision + 1, lastRequestId: input.requestId, lastActor: actor, updatedAt: Date.now() } });
    if (r.modifiedCount !== 1) throw new Error('目錄已變更，請重新載入');
    return read();
  }
  return { read, mutate };
}

export function presetPublicCatalog(doc: any) {
  return { presetsApi: 1, revision: doc.revision, decks: doc.decks.filter((d: any) => !d.deleted).map((d: any) => ({
    id: d.id, name: d.name, entries: d.entries, createdAt: d.createdAt, updatedAt: d.updatedAt,
    ...(d.notes ? { notes: d.notes } : {}), ...(d.coinPref ? { coinPref: d.coinPref } : {})
  })) };
}
