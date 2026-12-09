import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6707IfPresent } from './revert-v6707-draw-log.mjs';

export const V6706_PAIRS = {
  "oracle-admin/admin.html": [
    [
      "// v6.160 現行部署版本（純顯示用的對照值，出新版時順手更新即可）。\n//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.706';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n//   回傳 a <= b；任一邊格式不對回 true（＝不警告，寧可少叫也不要亂叫）。\n",
      "// v6.160 現行部署版本（純顯示用的對照值，出新版時順手更新即可）。\n//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.705';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n//   回傳 a <= b；任一邊格式不對回 true（＝不警告，寧可少叫也不要亂叫）。\n"
    ]
  ],
  "src/routes/game/+page.svelte": [
    [
      "  }\n  // v5.026 桌墊版：附加卡 hover 放大預覽 — 與 hand 共用同套 float overlay\n  function enterAttCard(e: PointerEvent, cardId: string) {\n    // 觸控與觸控筆點按會先觸發 pointerenter。浮動預覽只由滑鼠或觸控板開啟，點按直接進入詳細資料。\n    if (e.pointerType !== 'mouse' || dragging) return;\n    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();\n    // v5.028：viewport-aware 雙向 clamp\n    //   - 預設預覽在卡上方（preview bottom 對齊 rect.top）\n",
      "  }\n  // v5.026 桌墊版：附加卡 hover 放大預覽 — 與 hand 共用同套 float overlay\n  function enterAttCard(e: PointerEvent, cardId: string) {\n    if (dragging) return;\n    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();\n    // v5.028：viewport-aware 雙向 clamp\n    //   - 預設預覽在卡上方（preview bottom 對齊 rect.top）\n"
    ]
  ],
  "src/lib/version.ts": [
    [
      " * 每次 push 新版本前更新此字串，UI 會顯示在頁首，\n * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.706';\n",
      " * 每次 push 新版本前更新此字串，UI 會顯示在頁首，\n * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.705';\n"
    ]
  ],
  "static/site-version.txt": [
    [
      "6.706\n",
      "6.705\n"
    ]
  ]
};

export function revertV6706IfPresent(path, source) {
  let text = revertV6707IfPresent(path, normEol(String(source)));
  const pairs = V6706_PAIRS[path];
  if (!pairs || !pairs.some(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6706 逆轉 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
