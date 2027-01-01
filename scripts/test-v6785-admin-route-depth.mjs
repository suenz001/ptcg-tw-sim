// v6.785：正式站 nginx 把 /admin/ 交給舊後台的資料夾，找不到就回首頁外殼；外殼用相對路徑載程式 ⇒ 放在 src/routes/admin/ 底下的新頁面在正式站一定空白。
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// feedbacks 是更早的舊頁（同樣打不開，站長現在用 /admin/ 後台看回饋）；不可以再加
const check = (list) => assert.deepEqual(list.filter((x) => x !== 'feedbacks'), [], '新頁面不可以放在 /admin/ 底下，改放第一層（例：/admin-animations）');
// 只看檔案：資料夾搬走後可能留下空殼（全套沙盒重用時就會），空資料夾不是路由
const files = readdirSync(join(ROOT, 'src/routes/admin'), { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
  .map((e) => (e.parentPath ?? e.path).replaceAll('\\', '/').split('/src/routes/admin')[1].split('/')[1] ?? e.name);
assert.ok(files.length >= 1, '掃描器要掃得到東西');
check(files);
assert.throws(() => check(['feedbacks', '[page=animations]']), assert.AssertionError, '正對照：v6.784 的放法要被抓到');
assert.ok(existsSync(join(ROOT, 'src/routes/[page=animations]/+page.svelte')));
assert.match(readFileSync(join(ROOT, 'src/params/animations.ts'), 'utf8'), /\/\^admin-animations\$\/i\.test\(v\)/);
console.log('[v6785] 全部通過');
