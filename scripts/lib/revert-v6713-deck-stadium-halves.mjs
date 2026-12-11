import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6714IfPresent } from './revert-v6714-battle-dialogs.mjs';

export const V6713_PAIRS = {
  "src/lib/deck-posts/detail-view.ts": [
    [
      "\nimport type { Card } from '$lib/cards/types';\nimport { compareDeckCards, deckCardRank, DECK_RANK } from '$lib/decks/deck-order';\nimport { twoCardStadiumSide } from '$lib/decks/validation';\n\nexport type DetailGroupName = '寶可夢' | '訓練家' | '能量' | '未知卡片';\nexport interface DetailItem {\n",
      "\nimport type { Card } from '$lib/cards/types';\nimport { compareDeckCards, deckCardRank, DECK_RANK } from '$lib/decks/deck-order';\n\nexport type DetailGroupName = '寶可夢' | '訓練家' | '能量' | '未知卡片';\nexport interface DetailItem {\n"
    ],
    [
      "  count: number;\n  /** 官方卡圖網址；空字串＝沒有圖（未知卡片或資料缺圖）⇒ 只顯示文字、不能開大圖 */\n  imageUrl: string;\n  stadiumSide?: 0 | 1;\n}\nexport type DetailSubName = '物品' | '寶可夢道具' | '支援者' | '競技場';\nexport interface DetailSub { name: DetailSubName; total: number; items: DetailItem[] }\n",
      "  count: number;\n  /** 官方卡圖網址；空字串＝沒有圖（未知卡片或資料缺圖）⇒ 只顯示文字、不能開大圖 */\n  imageUrl: string;\n}\nexport type DetailSubName = '物品' | '寶可夢道具' | '支援者' | '競技場';\nexport interface DetailSub { name: DetailSubName; total: number; items: DetailItem[] }\n"
    ],
    [
      "      return;\n    }\n    known.push({ card: c, item: { key, cardId: e.cardId, name: c.name, sub: [c.setCode, c.collectorNumber].filter(Boolean).join(' '),\n      count: e.count, imageUrl: typeof c.imageUrl === 'string' ? c.imageUrl : '',\n      stadiumSide: twoCardStadiumSide(c.id) ?? undefined } });\n  });\n  // Array.prototype.sort 是穩定排序 ⇒ 同類同名（不同印刷）維持投稿裡的先後\n  known.sort((a, b) => compareDeckCards(a.card, b.card));\n",
      "      return;\n    }\n    known.push({ card: c, item: { key, cardId: e.cardId, name: c.name, sub: [c.setCode, c.collectorNumber].filter(Boolean).join(' '),\n      count: e.count, imageUrl: typeof c.imageUrl === 'string' ? c.imageUrl : '' } });\n  });\n  // Array.prototype.sort 是穩定排序 ⇒ 同類同名（不同印刷）維持投稿裡的先後\n  known.sort((a, b) => compareDeckCards(a.card, b.card));\n"
    ]
  ],
  "src/lib/deck-posts/DeckImageGrid.svelte": [
    [
      "    <li>\n      {#if card.imageUrl}\n        <button type=\"button\" onclick={() => onZoom(card.key)} aria-label={card.name + '，' + card.count + ' 張，看大圖'}>\n          <img src={cardThumb(card.imageUrl)} use:retryImg={card.imageUrl} alt={card.name} loading=\"lazy\" decoding=\"async\" width=\"245\" height=\"342\" data-stadium-side={card.stadiumSide} />\n          <span class=\"count\" aria-hidden=\"true\">{card.count}</span>\n        </button>\n      {:else}\n",
      "    <li>\n      {#if card.imageUrl}\n        <button type=\"button\" onclick={() => onZoom(card.key)} aria-label={card.name + '，' + card.count + ' 張，看大圖'}>\n          <img src={cardThumb(card.imageUrl)} use:retryImg={card.imageUrl} alt={card.name} loading=\"lazy\" decoding=\"async\" width=\"245\" height=\"342\" />\n          <span class=\"count\" aria-hidden=\"true\">{card.count}</span>\n        </button>\n      {:else}\n"
    ],
    [
      "  button { cursor: pointer; }\n  button:focus-visible { outline: 2px solid #236447; outline-offset: 1px; z-index: 1; }\n  img { display: block; width: 100%; height: 100%; object-fit: contain; border-radius: inherit; }\n  img[data-stadium-side] { object-fit: cover; }\n  img[data-stadium-side=\"0\"] { object-position: left center; }\n  img[data-stadium-side=\"1\"] { object-position: right center; }\n  .count {\n    position: absolute;\n    right: 3.3%;\n",
      "  button { cursor: pointer; }\n  button:focus-visible { outline: 2px solid #236447; outline-offset: 1px; z-index: 1; }\n  img { display: block; width: 100%; height: 100%; object-fit: contain; border-radius: inherit; }\n  .count {\n    position: absolute;\n    right: 3.3%;\n"
    ]
  ],
  "src/lib/decks/cardIdMigration.ts": [
    [
      "  '19626': '19623-1',   // 傳說的熔岩洞（19626 ＝ 官方「麻麻小魚」211/M-P）\n};\n\nexport function repairLegacyStadiumRightIds<T extends Pick<Deck, 'entries'>>(d: T): T {\n  const has = (id: string) => d.entries.some((x) => x.cardId === id && x.count > 0);\n  // 舊右半 id → 左半 id（由 TWO_CARD_STADIUM_SPLIT 反查，避免第三份清單漂移）\n  const leftOf: Record<string, string> = {};\n",
      "  '19626': '19623-1',   // 傳說的熔岩洞（19626 ＝ 官方「麻麻小魚」211/M-P）\n};\n\nexport function repairLegacyStadiumRightIds(d: Deck): Deck {\n  const has = (id: string) => d.entries.some((x) => x.cardId === id && x.count > 0);\n  // 舊右半 id → 左半 id（由 TWO_CARD_STADIUM_SPLIT 反查，避免第三份清單漂移）\n  const leftOf: Record<string, string> = {};\n"
    ]
  ],
  "src/lib/decks/deck-image.ts": [
    [
      "  name: string;\n  imageUrl: string;\n  count: number;\n  stadiumSide?: 0 | 1;\n}\n\nconst CARD_WIDTH = 245;\n",
      "  name: string;\n  imageUrl: string;\n  count: number;\n}\n\nconst CARD_WIDTH = 245;\n"
    ],
    [
      "/** 供牌組編輯器與公布欄共用，依傳入的顯示順序畫卡圖與實際張數。 */\nexport async function renderDeckImage(cards: readonly DeckImageCard[], signal?: AbortSignal): Promise<Blob> {\n  if (cards.length === 0) throw new Error('牌組沒有卡片。');\n  const snapshot = cards.map(({ name, imageUrl, count, stadiumSide }) => ({ name, imageUrl, count, stadiumSide }));\n  const { columns, width, height } = deckImageLayout(snapshot.length);\n  const requests = new Map<string, Promise<HTMLImageElement>>();\n  const images = await Promise.all(snapshot.map(card => {\n",
      "/** 供牌組編輯器與公布欄共用，依傳入的顯示順序畫卡圖與實際張數。 */\nexport async function renderDeckImage(cards: readonly DeckImageCard[], signal?: AbortSignal): Promise<Blob> {\n  if (cards.length === 0) throw new Error('牌組沒有卡片。');\n  const snapshot = cards.map(({ name, imageUrl, count }) => ({ name, imageUrl, count }));\n  const { columns, width, height } = deckImageLayout(snapshot.length);\n  const requests = new Map<string, Promise<HTMLImageElement>>();\n  const images = await Promise.all(snapshot.map(card => {\n"
    ],
    [
      "    const y = GAP + Math.floor(i / columns) * (CARD_HEIGHT + GAP);\n    const image = images[i];\n    if (image) {\n      if (card.stadiumSide === undefined) {\n        ctx.drawImage(image, x, y, CARD_WIDTH, CARD_HEIGHT);\n      } else {\n        const halfWidth = image.naturalWidth / 2;\n        ctx.drawImage(image, card.stadiumSide * halfWidth, 0, halfWidth, image.naturalHeight, x, y, CARD_WIDTH, CARD_HEIGHT);\n      }\n    } else {\n      ctx.fillStyle = '#3c4240';\n      ctx.fillRect(x, y, CARD_WIDTH, CARD_HEIGHT);\n",
      "    const y = GAP + Math.floor(i / columns) * (CARD_HEIGHT + GAP);\n    const image = images[i];\n    if (image) {\n      ctx.drawImage(image, x, y, CARD_WIDTH, CARD_HEIGHT);\n    } else {\n      ctx.fillStyle = '#3c4240';\n      ctx.fillRect(x, y, CARD_WIDTH, CARD_HEIGHT);\n"
    ]
  ],
  "src/routes/deck-posts/+page.svelte": [
    [
      "  import { downloadDeckImage, renderDeckImage } from '$lib/decks/deck-image';\n  import { buildDetailGroups, zoomableItems, stepZoomKey, loadDetailView, saveDetailView, type DetailView, type DetailItem } from '$lib/deck-posts/detail-view';\n  // <<< v6594-deck-post-thumbs\n  import { migrateDeck, migrateCardId, repairLegacyStadiumRightIds } from '$lib/decks/cardIdMigration';\n  import { newDeck, upsertDeck, loadDecks } from '$lib/decks/storage';\n  import { syncDeckToCloud, readLocalDecksRevUid, bumpCloudDecksRev, markDecksRevBumpPending } from '$lib/decks/cloud';   // ⭐v6.711 匯入後更新 rev\n  import {\n",
      "  import { downloadDeckImage, renderDeckImage } from '$lib/decks/deck-image';\n  import { buildDetailGroups, zoomableItems, stepZoomKey, loadDetailView, saveDetailView, type DetailView, type DetailItem } from '$lib/deck-posts/detail-view';\n  // <<< v6594-deck-post-thumbs\n  import { migrateDeck, migrateCardId } from '$lib/decks/cardIdMigration';\n  import { newDeck, upsertDeck, loadDecks } from '$lib/decks/storage';\n  import { syncDeckToCloud, readLocalDecksRevUid, bumpCloudDecksRev, markDecksRevBumpPending } from '$lib/decks/cloud';   // ⭐v6.711 匯入後更新 rev\n  import {\n"
    ],
    [
      "    downloadedByMe?: boolean;\n    mine?: boolean;\n  };\n  // 只復原能確定在 v6.328／v6.329 換號前形成的牌表。舊右半卡號現在屬於正式寶可夢。\n  const LEGACY_STADIUM_POST_CUTOFF = Date.parse('2026-09-08T00:00:00+08:00');\n  type MyPost = PostSummary & { status: 'published' | 'hidden' | 'deleted' };\n  /** 一則留言。⚠ 伺服器不回 uid：`mine` 是伺服器比對後的布林值。 */\n  type PostComment = {\n",
      "    downloadedByMe?: boolean;\n    mine?: boolean;\n  };\n  type MyPost = PostSummary & { status: 'published' | 'hidden' | 'deleted' };\n  /** 一則留言。⚠ 伺服器不回 uid：`mine` 是伺服器比對後的布林值。 */\n  type PostComment = {\n"
    ],
    [
      "    try {\n      const r = await api('/' + encodeURIComponent(id), { headers: await authHeaders() });\n      if (seq !== detailSeq) return;           // 玩家已關閉或改點別篇 ⇒ 不得把 modal 彈回來\n      const stored: PostDetail = r.post;\n      // 一般投稿採建檔時間；賽事牌表採伺服器歸檔時間，可能多年後才投稿。\n      const sourceAt = stored.tournament ? stored.tournament.finishedAt : stored.createdAt;\n      const post = Number.isFinite(sourceAt) && sourceAt > 0 && sourceAt < LEGACY_STADIUM_POST_CUTOFF\n        ? repairLegacyStadiumRightIds(stored)\n        : stored;\n      const { cards, missingIds, failedSets } = await loadDeckSets(post.entries.map((e) => e.cardId));\n      if (seq !== detailSeq) return;\n      // ⭐v6.677 loadDeckSets 改成個別卡包失敗不丟錯 ⇒ 這裡要自己當成錯誤（不可以無聲缺卡）\n",
      "    try {\n      const r = await api('/' + encodeURIComponent(id), { headers: await authHeaders() });\n      if (seq !== detailSeq) return;           // 玩家已關閉或改點別篇 ⇒ 不得把 modal 彈回來\n      const post: PostDetail = r.post;\n      const { cards, missingIds, failedSets } = await loadDeckSets(post.entries.map((e) => e.cardId));\n      if (seq !== detailSeq) return;\n      // ⭐v6.677 loadDeckSets 改成個別卡包失敗不丟錯 ⇒ 這裡要自己當成錯誤（不可以無聲缺卡）\n"
    ],
    [
      "                  {#if it.imageUrl}\n                    <button type=\"button\" class=\"dpv-tile\" onclick={() => openZoom(it.key)} aria-label={`${it.name}${it.sub ? '（' + it.sub + '）' : ''} ${it.count} 張，看大圖`}>\n                      <span class=\"dpv-img\">\n                        <img src={cardThumb(it.imageUrl)} use:retryImg={it.imageUrl} alt={it.name} loading=\"lazy\" decoding=\"async\" width=\"245\" height=\"342\" data-stadium-side={it.stadiumSide} />\n                        <span class=\"dpv-cnt\">×{it.count}</span>\n                      </span>\n                      <span class=\"dpv-nm\">{it.name}</span>\n",
      "                  {#if it.imageUrl}\n                    <button type=\"button\" class=\"dpv-tile\" onclick={() => openZoom(it.key)} aria-label={`${it.name}${it.sub ? '（' + it.sub + '）' : ''} ${it.count} 張，看大圖`}>\n                      <span class=\"dpv-img\">\n                        <img src={cardThumb(it.imageUrl)} use:retryImg={it.imageUrl} alt={it.name} loading=\"lazy\" decoding=\"async\" width=\"245\" height=\"342\" />\n                        <span class=\"dpv-cnt\">×{it.count}</span>\n                      </span>\n                      <span class=\"dpv-nm\">{it.name}</span>\n"
    ],
    [
      "    <div class=\"dpz\" role=\"dialog\" aria-modal=\"true\" aria-label={`卡片大圖：${zoomItem.name}`} onclick={(e) => e.stopPropagation()}>\n      <div class=\"dpz-img\">\n        <!-- 圖片模式已載縮圖；文字模式只載這張大圖。 -->\n        <img src={zoomItem.imageUrl} use:retryImg={{ url: zoomItem.imageUrl, width: 900 }} alt={zoomItem.name} decoding=\"async\" data-stadium-side={zoomItem.stadiumSide} style:background-image={detailView !== 'text' ? `url(\"${cardThumb(zoomItem.imageUrl)}\")` : null} />\n      </div>\n      <div class=\"dpz-info\">\n        <b class=\"dpz-name\">{zoomItem.name}</b>\n",
      "    <div class=\"dpz\" role=\"dialog\" aria-modal=\"true\" aria-label={`卡片大圖：${zoomItem.name}`} onclick={(e) => e.stopPropagation()}>\n      <div class=\"dpz-img\">\n        <!-- 圖片模式已載縮圖；文字模式只載這張大圖。 -->\n        <img src={zoomItem.imageUrl} use:retryImg={{ url: zoomItem.imageUrl, width: 900 }} alt={zoomItem.name} decoding=\"async\" style:background-image={detailView !== 'text' ? `url(\"${cardThumb(zoomItem.imageUrl)}\")` : null} />\n      </div>\n      <div class=\"dpz-info\">\n        <b class=\"dpz-name\">{zoomItem.name}</b>\n"
    ],
    [
      "  .dpz-img img { display: block; height: auto; aspect-ratio: 63 / 88; object-fit: contain; border-radius: 10px; background: center / contain no-repeat;\n    width: min(100%, calc((100vh - var(--safe-top, 0px) - var(--safe-bottom, 0px) - 150px) * 63 / 88));\n    width: min(100%, calc((100dvh - var(--safe-top, 0px) - var(--safe-bottom, 0px) - 150px) * 63 / 88)); }\n  /* 傳說競技場的左右編號共用橫圖；縮圖、放大原圖與放大時的縮圖底圖都只顯示對應半張。 */\n  .dpv-img img[data-stadium-side], .dpz-img img[data-stadium-side] { object-fit: cover; background-size: cover; }\n  .dpv-img img[data-stadium-side=\"0\"], .dpz-img img[data-stadium-side=\"0\"] { object-position: left center; background-position: left center; }\n  .dpv-img img[data-stadium-side=\"1\"], .dpz-img img[data-stadium-side=\"1\"] { object-position: right center; background-position: right center; }\n  .dpz-info { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: center; gap: 4px 10px; font-size: .88rem; text-align: center; }\n  .dpz-name { font-size: .98rem; overflow-wrap: anywhere; }\n  .dpz-sub, .dpz-pos { font-size: .76rem; opacity: .7; }\n",
      "  .dpz-img img { display: block; height: auto; aspect-ratio: 63 / 88; object-fit: contain; border-radius: 10px; background: center / contain no-repeat;\n    width: min(100%, calc((100vh - var(--safe-top, 0px) - var(--safe-bottom, 0px) - 150px) * 63 / 88));\n    width: min(100%, calc((100dvh - var(--safe-top, 0px) - var(--safe-bottom, 0px) - 150px) * 63 / 88)); }\n  .dpz-info { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: center; gap: 4px 10px; font-size: .88rem; text-align: center; }\n  .dpz-name { font-size: .98rem; overflow-wrap: anywhere; }\n  .dpz-sub, .dpz-pos { font-size: .76rem; opacity: .7; }\n"
    ]
  ],
  "src/routes/decks/+page.svelte": [
    [
      "    const name = active.name;\n    const cards = activeEntries.map(({ card, entry }) => ({\n      name: card.name, imageUrl: card.imageUrl, count: entry.count,\n      stadiumSide: twoCardStadiumSide(card.id) ?? undefined,\n    }));\n    exportingImage = true;\n    exportImageError = '';\n",
      "    const name = active.name;\n    const cards = activeEntries.map(({ card, entry }) => ({\n      name: card.name, imageUrl: card.imageUrl, count: entry.count,\n    }));\n    exportingImage = true;\n    exportImageError = '';\n"
    ]
  ],
  "oracle-admin/admin.html": [
    [
      "// v6.160 現行部署版本（純顯示用的對照值，出新版時順手更新即可）。\n//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.713';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n//   回傳 a <= b；任一邊格式不對回 true（＝不警告，寧可少叫也不要亂叫）。\n",
      "// v6.160 現行部署版本（純顯示用的對照值，出新版時順手更新即可）。\n//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.712';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n//   回傳 a <= b；任一邊格式不對回 true（＝不警告，寧可少叫也不要亂叫）。\n"
    ]
  ],
  "src/lib/version.ts": [
    [
      " * 每次 push 新版本前更新此字串，UI 會顯示在頁首，\n * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.713';\n",
      " * 每次 push 新版本前更新此字串，UI 會顯示在頁首，\n * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.712';\n"
    ]
  ],
  "static/site-version.txt": [
    [
      "6.713\n",
      "6.712\n"
    ]
  ]
};

export function revertV6713IfPresent(path, source) {
  let text = revertV6714IfPresent(path, normEol(String(source)));   // ⭐v6.714 由新到舊：先還原 v6.714
  const pairs = V6713_PAIRS[path];
  if (!pairs || !pairs.some(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6713 逆轉 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
