#!/usr/bin/env node
// v6.742 守衛（站長 2026-12-21：「先直接把測試的入口改成正式入口，讓玩家們能先玩」）
//   積分賽入口從隱藏網址 ?ranked=1 改成「線上對戰大廳」：
//   A 入口條件（rkEntry）實際求值：線上大廳三個步驟為真；本機對戰／未選模式／房間內／錦標賽為假；?ranked=1 照舊為真
//   B 狀態請求仍被 rkEntry 閘住、只發一次（rkStatusLoaded）；按鈕仍要伺服器回 visible
//   C 突變：拿掉模式／錦標賽／房間內任一條件必紅（反安慰劑）
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PRODUCT = process.env.V6742_PRODUCT_ROOT || ROOT;
const PAGE = readFileSync(join(PRODUCT, 'src/routes/game/+page.svelte'), 'utf8').replace(/\r\n/g, '\n');
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.message ?? e).slice(0, 240)); fail++; } };

/** 抽出 rkEntry 的條件式，代入情境求值（不抄第二份判準）。 */
function entryFn(src) {
  const m = src.match(/const rkEntry = \$derived\(([^\n]+)\);\n/);
  if (!m) return null;
  return new Function('rkEntryUrl', 'isTournament', 'mode', 'onlineStep', 'rkRoomCode', 'roomCode', 'return (' + m[1] + ');');
}
const CASES = [
  // [說明, rkEntryUrl, isTournament, mode, onlineStep, 期望, rkRoomCode, roomCode]
  // ⭐v6.746（Rule 40；站長 2026-12-22）：積分賽有自己的分頁 ⇒ 一般線上大廳不再顯示、也不發請求
  ['線上大廳：加入房間', false, false, 'online', 'join', false],
  ['線上大廳：選擇', false, false, 'online', 'choose', false],
  ['線上大廳：建立房間', false, false, 'online', 'create', false],
  ['從積分賽頁進來的線上大廳', true, false, 'online', 'join', true],
  ['線上：在一般房間裡（對戰中／等人）', false, false, 'online', 'room', false, '', 'ABCD'],
  ['線上：在積分賽房裡（重新整理後要讀得到階級名稱）', false, false, 'online', 'room', true, 'RK12', 'RK12'],
  ['線上：上一場積分賽房號還在、現在是別的房間', false, false, 'online', 'room', false, 'RK12', 'ABCD'],
  ['本機對戰', false, false, 'local', 'join', false],
  ['還沒選模式（onlineStep 預設 join）', false, false, null, 'join', false],
  ['錦標賽頁', false, true, 'online', 'join', false],
  ['隱藏網址 ?ranked=1（舊測試方式保留）', true, false, null, 'join', true],
];
function check(fn) {
  const bad = [];
  for (const [d, u, it, mo, st, want, rk = '', rc = ''] of CASES) if (Boolean(fn(u, it, mo, st, rk, rc)) !== want) bad.push(d);
  return bad;
}

console.log('A 入口條件');
t('A1 rkEntry 是 $derived，條件逐情境求值正確', () => {
  const fn = entryFn(PAGE);
  assert.ok(fn, '找不到 const rkEntry = $derived(...)');
  assert.deepEqual(check(fn), []);
});
t('A2 ?ranked=1 仍由 rankedEntryRequested 判定（不在頁面另寫一份）', () => {
  assert.match(PAGE, /const rkEntryUrl = rankedEntryRequested\(typeof location !== 'undefined' \? location\.search : ''\);/);
});

console.log('B 請求與按鈕閘門');
t('B1 狀態請求只在 rkEntry 為真、已登入、非匿名時發一次', () => {
  assert.match(PAGE, /if \(!rkEntry \|\| rkStatusLoaded \|\| !firebaseUser \|\| isAnonymous\) return;\n\s*rkStatusLoaded = true;\n\s*void rankedStatus\(\)/);
  assert.equal((PAGE.match(/rankedStatus\(\)/g) || []).length, 1, 'rankedStatus 只能有一個呼叫點');
});
t('B2 按鈕仍要伺服器回 visible 才出現', () => {
  assert.ok(PAGE.includes('{#if rkEntry && rkStatus?.visible}'));
});

t('B3 開局登記與結束回報兩個 effect 不可以被 rkEntry 擋住（入口條件跟計分無關）', () => {
  const a = PAGE.indexOf('// ⭐v6.694 積分賽房的對局「雙方都完成開局」'), b = PAGE.indexOf('// <<< v6693-ranked-queue', a);
  assert.ok(a > 0 && b > a && b - a < 6000, '區塊定位失敗');
  const blk = PAGE.slice(a, b);
  assert.ok(blk.includes('rankedBind(') && blk.includes('rankedReport('), '區塊裡應該有登記與回報');
  assert.ok(!/\brkEntry\b/.test(blk), '登記／回報讀了 rkEntry');
});
t('B4 換帳號會清掉狀態重讀；結算成功後重讀一次', () => {
  assert.match(PAGE, /const uid = firebaseUser\?\.uid \?\? '';\n\s*if \(uid === rkStatusUid\) return;\n\s*rkStatusUid = uid;\n\s*rkStatusLoaded = false;\n\s*rkStatus = null;\n\s*rkStatusNonce\+\+;/, '清除後要用 nonce 叫讀取 effect 重跑（rkStatusLoaded 不是 $state）');
  assert.ok(PAGE.includes('void rankedStatus().then(rkAdoptStatusFor(firebaseUser.uid));'), '舊帳號的回應不可蓋掉新帳號');
  assert.ok(PAGE.includes("return (st: RankedStatus | null) => { if ((firebaseUser?.uid ?? '') === uid) { rkStatus = st; rkStatusFailed = !st; } };"));
  assert.ok(PAGE.indexOf('rkStatusUid = uid;') < PAGE.indexOf('void rankedStatus()'), '清除的 effect 要排在讀取的 effect 前面');
  assert.match(PAGE, /void rkStatusNonce;\n\s*if \(!rkEntry \|\| rkStatusLoaded/);
  assert.ok(PAGE.includes("rkStatusLoaded = false; rkStatusNonce++;"));
});

console.log('C 突變（反安慰劑）');
const MUTS = [
  ['一般線上大廳又出現', 'rkEntryUrl || ', "rkEntryUrl || (mode === 'online' && onlineStep === 'join') || "],
  ['拿掉隱藏網址', 'rkEntryUrl || ', ''],
  ['拿掉積分賽房條件', " || (!!rkRoomCode && roomCode === rkRoomCode)", ''],
  ['積分賽房不比對房號', '(!!rkRoomCode && roomCode === rkRoomCode)', '(!!rkRoomCode)'],
];
t('C1 每個突變都讓 A1 判準翻紅', () => {
  const survived = [];
  for (const [name, a, b] of MUTS) {
    // 只在 rkEntry 那一行裡突變（同樣字面在頁面別處也有）
    const line = PAGE.match(/const rkEntry = \$derived\([^\n]+\);\n/)[0];
    assert.equal(line.split(a).length - 1, 1, '錨點在 rkEntry 那一行不唯一：' + name);
    const fn = entryFn(PAGE.replace(line, line.replace(a, b)));
    if (fn && check(fn).length === 0) survived.push(name);
  }
  assert.deepEqual(survived, []);
});

console.log(`\n=== v6.742：${pass} PASS / ${fail} FAIL ===`);
if (fail) process.exitCode = 1;
