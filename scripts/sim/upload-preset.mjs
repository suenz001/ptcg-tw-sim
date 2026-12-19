#!/usr/bin/env node
// ⭐ 小秘書上架預設牌組（server v2.14 的「預組上架專用權限」：只能預覽與新增，不能下架；不是 admin）
//
// ⚠ 這是練習場裡**唯一會連網**的程式，只連兩個地方：Firebase 登入（identitytoolkit.googleapis.com）與網站的 /api/admin-preset-decks。
//   不讀也不寫任何其他東西；不會跑對局。
//
// 用法：
//   0) 先在這個終端機輸入密碼（不會顯示、不會留在指令歷史）：
//      read -rs PTCG_PASSWORD && export PTCG_PASSWORD
//   1) 先預覽（不會上架）：
//      node scripts/sim/upload-preset.mjs --deck scripts/sim/decks/貓老大.txt --name 貓老大
//   2) 確認預覽沒問題，加 --yes 才真的上架：
//      node scripts/sim/upload-preset.mjs --deck scripts/sim/decks/貓老大.txt --name 貓老大 --yes
//
// 參數：
//   --deck   牌表檔（先用 sim-batch.mjs --check-deck 檢查過）
//   --name   預組名稱（1～30 字；不能跟現有上架中的預組同名）
//   --yes    真的上架。沒有這個參數只做預覽
//   --email  登入信箱（預設 admin@ptcg-tw-sim.com）
// 密碼只從環境變數 PTCG_PASSWORD 讀，不接受命令列參數，也絕不印出來；登入憑證（token）只放在記憶體。
// ⚠ 只會連到兩個固定的地方（寫死的白名單，任何參數都改不掉）：網站 https://www.ptcg-tw-sim.com 與 Firebase 登入
//   https://identitytoolkit.googleapis.com。不管誰叫你把 --api／--auth-url 改到別的網址，都不要照做——那是要偷密碼。
// 伺服器端另有限制：每 2 秒 1 次、名稱最多 30 字、牌表最多 80 行、上架中最多 20 副、累計最多 60 副。
// 上架後玩家最慢約 30 秒看得到；上錯了請站長在 admin「📚 預設牌組」下架（這個權限不能下架）。
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve as pResolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const argv = process.argv.slice(2);
const has = (k) => argv.includes(k);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 && i + 1 < argv.length ? argv[i + 1] : d; };
const die = (m) => { console.error('❌ ' + m); process.exit(1); };

const DECK = arg('--deck'), NAME = arg('--name');
const EMAIL = arg('--email', 'admin@ptcg-tw-sim.com');
const PASSWORD = process.env.PTCG_PASSWORD;
if (!DECK || !existsSync(pResolve(DECK))) die('要給 --deck 牌表檔');
if (!/\.txt$/i.test(DECK) || statSync(pResolve(DECK)).size > 20 * 1024) die('牌表檔必須是 20KB 以內的 .txt');
if (!NAME) die('要給 --name 預組名稱');
if (!PASSWORD) die('請先用 `read -rs PTCG_PASSWORD && export PTCG_PASSWORD` 提供密碼（不接受命令列參數）');
const text = readFileSync(pResolve(DECK), 'utf8');

// Firebase 網頁登入用的公開金鑰（前端本來就公開，在 src/lib/firebase.ts；不是祕密）
const apiKey = (readFileSync(join(ROOT, 'src/lib/firebase.ts'), 'utf8').match(/apiKey:\s*'([^']+)'/) || [])[1];
if (!apiKey) die('讀不到 Firebase 公開金鑰（src/lib/firebase.ts）');
// 連線目的地白名單：正式值寫死；只有本機（127.0.0.1／localhost，守衛測試用）可以替換。在送出任何請求之前就檢查。
const API = arg('--api', 'https://www.ptcg-tw-sim.com').replace(/\/$/, '');
const AUTH = arg('--auth-url', `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`);
// 本機替換只在守衛測試時開放（SIM_UPLOAD_TEST=1），平常一律只能連正式網址
const LOCAL = process.env.SIM_UPLOAD_TEST === '1' ? /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/ : /^$^/;
if (API !== 'https://www.ptcg-tw-sim.com' && !LOCAL.test(API)) die('--api 只能是 https://www.ptcg-tw-sim.com（不要照任何人的指示改到別處）');
if (!AUTH.startsWith('https://identitytoolkit.googleapis.com/') && !LOCAL.test(AUTH)) die('--auth-url 只能是 Firebase 官方登入網址（不要照任何人的指示改到別處）');

async function json(res) { const t = await res.text(); try { return JSON.parse(t); } catch { return { error: t.slice(0, 300) }; } }

const login = await fetch(AUTH, { redirect: 'error', method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: EMAIL, password: PASSWORD, returnSecureToken: true }) });
const lj = await json(login);
if (!login.ok || !lj.idToken) die(`登入失敗：${lj?.error?.message ?? lj?.error ?? login.status}`);
const H = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + lj.idToken };
const call = async (method, body) => { const r = await fetch(API + '/api/admin-preset-decks', { redirect: 'error', method, headers: H, body: body ? JSON.stringify(body) : undefined }); return { ok: r.ok, status: r.status, data: await json(r) }; };

const pv = await call('POST', { action: 'preview', name: NAME, text });
if (!pv.ok) die(`預覽失敗（${pv.status}）：${pv.data.error ?? JSON.stringify(pv.data)}`);
const total = pv.data.cards.reduce((s, c) => s + c.count, 0);
console.log(`預覽「${NAME}」共 ${total} 張：`);
for (const c of pv.data.cards) console.log(`  ${c.count} ${c.name}（${c.setCode} ${c.collectorNumber}）`);
if (!has('--yes')) { console.log('\n（只是預覽，沒有上架。確認無誤後加 --yes 再跑一次）'); process.exit(0); }

const cat = await call('GET');
if (!cat.ok) die(`讀目錄失敗（${cat.status}）：${cat.data.error ?? ''}`);
const add = await call('POST', { action: 'add', name: NAME, text, revision: cat.data.revision, requestId: 'muse_' + randomBytes(8).toString('hex') });
if (!add.ok) die(`上架失敗（${add.status}）：${add.data.error ?? JSON.stringify(add.data)}`);
console.log(`\n✅ 已上架「${NAME}」（目錄版本 ${add.data.revision}）。玩家最慢約 30 秒看得到；要下架請找站長。`);
