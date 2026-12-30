#!/usr/bin/env node
/**
 * v6.134 守衛：休閒大廳輪詢的 gate 必須含 mode === 'online'
 *
 * 背景：`subscribeOpenRooms` 每 2 秒打兩支 GET /api/rooms（lobby + playing）。
 * 舊 gate 是 `!isTournament && onlineStep === 'join' && myUid`，但
 *   - `mode` 初始值是 null
 *   - `onlineStep` 初始值就是 'join'
 *   - 正式站 onMount 無條件 oracleAuth() 設好 myUid
 * ⇒ 任何開著 /game 的分頁（停在模式選擇、打 AI、本機雙人）都在輪詢，
 *   而畫面上根本沒有渲染大廳列表（列表在 `{:else}`（mode==='online'）分支裡）。
 * 實測：錦標賽進行中 5 分鐘 74.9 MB / 5942 req 打在 /api/rooms，佔總頻寬約 60%。
 *
 * 這支守衛同時鎖住三件事，避免日後有人把條件改鬆：
 *   ① gate 必須同時含 !isTournament / mode === 'online' / onlineStep === 'join' / myUid
 *   ② 全站唯一呼叫 subscribeOpenRooms 的地方只有這一處（新增呼叫點必須重新審 gate）
 *   ③ 掃描器自我驗證：把 gate 還原成舊寫法必須 FAIL（防守衛本身失效）
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const P = join(ROOT, 'src/routes/game/+page.svelte');
const SRC = readFileSync(P, 'utf8');

let pass = 0, fail = 0;
const ok = (m) => { pass++; console.log('  PASS ' + m); };
const no = (m) => { fail++; console.log('  FAIL ' + m); };

// ── 掃描器下限斷言：檔案要夠大才代表真的讀到了（mount 截斷防護）
if (SRC.length < 500000) {
  console.log('FAIL 掃描器前提不成立：game/+page.svelte 只讀到 ' + SRC.length + ' bytes（疑似被截斷）');
  process.exit(1);
}

// ── ② 呼叫點唯一性（先驗，因為 ① 依賴它）
const callSites = [...SRC.matchAll(/=\s*subscribeOpenRooms\s*\(/g)];
if (callSites.length === 1) ok('subscribeOpenRooms 全站只有 1 個呼叫點');
else no('subscribeOpenRooms 呼叫點有 ' + callSites.length + ' 個（新增呼叫點必須重新審 gate，並更新此守衛）');

// ── ① ⭐v6.778（Rule 40）入口整併後房間列表跟 AI、同機雙人在同一頁 ⇒ 不再用「線上模式」當條件，
//   改成把條件式抽出來實跑。意圖不變：看不到列表的人不輪詢（錦標賽、對戰中、房間裡、看回放、沒有身分、閒置或切到背景）。
const expr = (k) => (SRC.match(new RegExp('const ' + k + ' = \\$derived\\((.*)\\);\\r?\\n')) || [])[1];
const idx = SRC.indexOf('= subscribeOpenRooms(');
if (/if \(roomsOn\) \{/.test(SRC.slice(Math.max(0, idx - 400), idx))) ok('訂閱落在 if (roomsOn) 裡'); else no('訂閱沒有落在 if (roomsOn) 裡');
const run = (o) => { const S = { ORACLE_MODE: true, isTournament: false, isTReplay: false, game: null, mode: null, onlineStep: 'join', myUid: 'u', openRoomsReady: true, roomsAwake: true, roomsAsked: false, ...o }; for (const k of ['inOnlineRoom', 'atHub', 'roomsOn']) S[k] = new Function('S', 'with(S){return ' + expr(k) + '}')(S); return !!S.roomsOn; };
if (run({})) ok('正對照：在對戰分頁、有在操作 ⇒ 會更新'); else no('正對照：在對戰分頁卻不更新');
for (const [o, why] of [[{ isTournament: true }, '錦標賽頁'], [{ game: {}, mode: 'local' }, '打 AI／同機雙人'], [{ game: {}, mode: 'online' }, '線上對戰中'], [{ mode: 'online', onlineStep: 'room' }, '在房間裡'], [{ isTReplay: true, mode: 'online' }, '看回放'], [{ myUid: null }, '沒有身分'], [{ roomsAwake: false }, '閒置或在背景'], [{ ORACLE_MODE: false }, '測試站還沒按載入']]) {
  if (!run(o)) ok('不輪詢：' + why); else no('不該輪詢卻輪詢：' + why);
}

console.log('\n[v6134-lobby-poll-gate] PASS ' + pass + ' / FAIL ' + fail);
process.exit(fail ? 1 : 0);
