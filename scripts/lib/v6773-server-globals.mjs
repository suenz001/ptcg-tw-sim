// v6.773 給「把伺服器補丁的一小段抽出來跑」的舊守衛用：補丁最上層的共用函式在抽出來的片段裡看不到 ⇒ 掛到全域。
//   ptcgClientIp／ptcgCap* 用補丁裡的真函式（不抄第二份）；線索與作廢只是空動作，另由 test-v6773 守。
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const src = readFileSync(join(ROOT, 'oracle-admin/server_admin_patch.js'), 'utf8').replace(/\r\n/g, '\n');
const a = src.indexOf('// >>> v237-shared-helpers'), b = src.indexOf('// <<< v237-shared-helpers');
if (a >= 0 && b > a) Object.assign(globalThis, new Function(src.slice(a, b) + ';return { ptcgClientIp, ptcgCapMap, ptcgCapRateMap };')());
Object.assign(globalThis, { ptcgTraceBg() {}, ptcgTraceReq() {}, seasonRankInvalidate() {} });
