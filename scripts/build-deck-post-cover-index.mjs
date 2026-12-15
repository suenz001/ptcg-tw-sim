// 建置後輸出公布欄選卡用的精簡索引，不把完整卡包帶進投稿視窗。
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const read = (name) => JSON.parse(readFileSync(join(root, 'static', 'cards', name + '.json'), 'utf8'));
const index = Object.create(null);
for (const { code } of read('index')) {
  for (const card of read(code)) {
    if (!card?.id || !card.name || !card.imageUrl) continue;
    index[card.id] = [card.name, card.setCode, card.collectorNumber, card.imageUrl];
  }
}
writeFileSync(join(root, 'build', 'deck-post-cover-index.json'), JSON.stringify(index));
console.log('公布欄代表卡索引：' + Object.keys(index).length + ' 張');
