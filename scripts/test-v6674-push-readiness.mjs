#!/usr/bin/env node
/**
 * v6.674 守衛：推播「有開通知卻收不到」——大廳提醒＋伺服器推播結果彙整（server v1.89）
 *
 * 背景（站長 2026-11-29，玩家回報「明明有報名網站賽而且有開通知，但是根本沒收到通知」、晚上 9 點瑞士輪尤其多）：
 *   正式站實查（11/27～28 四場網站賽）：伺服器每一輪都有推（每輪推出場數＝場數扣掉輪空），
 *   但報名者只有約四成在伺服器有推播登記（73 人 29 人、64 人 27 人、36 人 14 人、31 人 15 人）。
 *   ⇒ 問題在玩家裝置沒有登記成功，而且畫面完全沒告訴他們：
 *      ① 通知狀態只顯示在「🪪 個人資料」分頁，報名的人看不到；
 *      ② 狀態判準只在「瀏覽器有訂閱、伺服器沒登記」才示警，瀏覽器端訂閱就失敗的人被顯示成「運作中」。
 *   另外伺服器端被 Apple／Google 退回（404／410）而清掉的失效訂閱完全沒有紀錄，事後查不出來。
 *
 * 【A】通知整體狀態（notifyOverall，抽出 $derived 的本體實跑）
 *   A1 開關開、權限允許、最近一次登記不是成功（瀏覽器也沒有訂閱）⇒ server-missing（舊版誤報「運作中」）
 *   A2 正對照：登記成功 ⇒ on；狀態尚未讀到（null）⇒ on（不在剛進頁時閃警告）
 *   A3 正對照：iPhone 未安裝 ⇒ ios；被封鎖 ⇒ blocked；開關關著 ⇒ off（判斷順序不變）
 * 【B】大廳提醒
 *   B1 「有進行中的報名」判準：已報名且沒棄賽、沒結束才算
 *   B2 提醒放在賽事清單上方（賽事分頁一進來就看得到），條件＝有進行中的報名且狀態不是 on，可以 ✕ 收起
 *   B3 說明文字只有一份（NOTIFY_HELP），個人資料分頁與大廳提醒共用；每種非 on 狀態都有說明
 *   B4 不多打伺服器：新增的程式裡沒有 tApi／fetch（只有玩家按「重新連線」才呼叫既有的自測）
 * 【C】伺服器推播結果彙整（抽 v179-push-yield 區塊、注入假 web-push 實跑）
 *   C1 成功／失效（404、410）／其他失敗（403、逾時）分別計數
 *   C2 彙整一行 log 後歸零；沒有送過就不印
 *   C3 推播本身的結果原封轉交給呼叫端（成功值與錯誤都不變）
 *   C4 計時器 unref（不讓程序多活）、不查資料庫
 *   B5 大廳會讀診斷（effect 接線）、自動登記結束才算試過、伺服器節流有專屬訊息（審查 P2-1／P2-2／P3-1）
 *   B6 提醒判準實跑：自動登記跑完才提醒、伺服器沒開推播不提醒、按重新連線失敗留著、可 ✕ 收起（審查 P2-1／P3-1／P3-2）
 * 【H】HEAD-FAIL：BASE（v6.673）A1、B2、B3、B5、B6、C1、C2 必紅（缺席的東西回哨兵，不整支 throw）
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE_SHA = '0c78243e';   // v6.673（main 上）
const PG = 'src/routes/game/+page.svelte', SAP = 'oracle-admin/server_admin_patch.js';
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' — ' + String(x).slice(0, 500) : '')); } };
const rd = (rel) => readFileSync(join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
const MISSING = '__MISSING__';

// ── 抽 notifyOverall 的本體 ──
function overallFn(pg) {
  const a = pg.indexOf('const notifyOverall = $derived.by<');
  if (a < 0) return null;
  const b = pg.indexOf('(() => {', a), e = pg.indexOf('\n  });', b);
  if (b < 0 || e < 0 || e - b > 3000) return null;
  const body = pg.slice(b + 8, e);
  return new Function('notifyIOSNeedsInstall', 'notifyDiag', 'notifyPerm', 'notifyEnabled', body);
}
function liveRegFn(pg) {
  const m = /const tHasLiveReg = \$derived\((tEvents\.some\([^\n]*\))\);/.exec(pg);
  return m ? new Function('tEvents', 'return ' + m[1].replace(/\(e: any\)/g, '(e)') + ';') : null;
}
function helpMap(pg) {
  const a = pg.indexOf('const NOTIFY_HELP: Record<string, string> = {');
  if (a < 0) return null;
  const e = pg.indexOf('\n  };', a);
  return new Function('return ' + pg.slice(pg.indexOf('{', a), e + 4).replace(/;$/, '') + ';')();
}

function clientChecks(pg) {
  const r = {};
  const f = overallFn(pg);
  const D = (x) => ({ supported: true, permission: 'granted', enabled: true, swRegistered: true, pushSubscribed: false, iosNeedsInstall: false, serverRegistered: false, serverStage: '', serverDetail: '', pushHost: '', ...x });
  const run = (...a) => (f ? f(...a) : MISSING);
  r.A1 = [run(false, D({ pushSubscribed: false, serverRegistered: false, serverStage: 'subscribe-failed' }), 'granted', true),
          run(false, D({ pushSubscribed: false, serverRegistered: false, serverStage: '' }), 'granted', true)];
  r.A2 = [run(false, D({ pushSubscribed: true, serverRegistered: true, serverStage: 'ok' }), 'granted', true), run(false, null, 'granted', true)];
  r.A3 = [run(true, D({ supported: false }), 'default', false), run(false, D({}), 'denied', true), run(false, D({}), 'granted', false)];
  r.A4 = run(false, D({ serverRegistered: true }), 'default', true);   // 開關記著開、權限被撤銷 ⇒ off（複審 P3-a）
  const lr = liveRegFn(pg);
  r.B1 = lr ? [lr([{ registered: true, status: 'checkin' }]), lr([{ registered: true, dropped: true, status: 'checkin' }]),
               lr([{ registered: true, status: 'finished' }]), lr([{ registered: false, status: 'registration' }]), lr([]),
               lr([{ registered: true, status: 'running', checkedIn: false }]), lr([{ registered: true, status: 'running', checkedIn: true }])] : MISSING;
  // B2：提醒區塊位置與條件
  const bA = pg.indexOf('<!-- >>> v6674-push-readiness'), bB = pg.indexOf('<!-- <<< v6674-push-readiness -->');
  const blk = bA >= 0 && bB > bA ? pg.slice(bA, bB) : '';
  const listAt = pg.indexOf("{#if tEvents.length === 0}");
  r.B2 = { has: !!blk, before: bA >= 0 && listAt > bB && listAt - bB < 200,
    cond: blk.includes('{#if tNotifyAlertOn}'),
    close: blk.includes('onclick={() => (tNotifyAlertHidden = true)}'), help: blk.includes('{NOTIFY_HELP[notifyOverall] ??'),
    offBtn: blk.includes('onNotifyToggle(true)'), fixBtn: blk.includes('runPushSelfTest()') };
  // B3：說明只有一份
  const help = (() => { try { return helpMap(pg); } catch { return null; } })();
  r.B3 = help ? { keys: Object.keys(help).sort().join(','), dup: Object.values(help).filter((t) => pg.split(t).length - 1 !== 1).length,
    profileUses: /\{#if notifyOverall !== 'on' && notifyOverall !== 'off'\}\s*<p class="tourn-nt-note nt-warn">\{NOTIFY_HELP\[notifyOverall\]\}<\/p>/.test(pg) } : MISSING;
  // B4：新增的程式（兩個哨兵區塊）沒有直接打伺服器
  const scr = (() => { const s = pg.indexOf('  // >>> v6674-push-readiness\n  // 每種狀態'), e = pg.indexOf('  // <<< v6674-push-readiness', s); return s >= 0 && e > s ? pg.slice(s, e) : ''; })();
  r.B4 = { len: scr.length + blk.length, net: /tApi\(|fetch\(/.test(scr + blk) };
  // B5：大廳會去讀診斷（effect 依賴 tHasLiveReg 與 _pushSubDone、呼叫 refreshNotifyDiag）；自動登記結束（成敗皆同）設 _pushSubTried（審查 P2-2／P2-1）
  r.B5 = { effect: /\$effect\(\(\) => \{ const _done = _pushSubDone; void _done; if \(tHasLiveReg\) void refreshNotifyDiag\(\); \}\);/.test(scr),
    tried: (pg.match(/\} finally \{ (await refreshNotifyDiag\(\); )?_pushSubTried = true; \} \}\)\(\);/g) || []).length === 3
      && /\} finally \{ await refreshNotifyDiag\(\); _pushSubTried = true; \} \}\)\(\);   \/\* ⭐v6\.674（複審 P2-b）/.test(pg),   // 自動登記、開啟通知、首次詢問三處（複審 P2-a）
    fixBtn: pg.includes("{:else if notifyOverall === 'server-missing' || (notifyOverall === 'on' && pushSelfTestMsg && !pushSelfTestMsg.ok)}"),   // 複審 P3-c
    throttled: /if \(r\?\.throttled\) pushSelfTestMsg = /.test(pg) };
  // B6：提醒開關的判準實跑（抽 tNotifyAlertOn 的運算式）
  const m6 = /const tNotifyAlertOn = \$derived\(([\s\S]*?)\);\n/.exec(pg);
  if (m6) {
    const f6 = new Function('tNotifyAlertHidden', 'tHasLiveReg', 'pushSelfTestMsg', 'notifyOverall', '_pushSubTried', 'notifyDiag', 'return (' + m6[1] + ');');
    r.B6 = [
      f6(false, true, null, 'server-missing', false, { serverStage: '' }),          // 自動登記還沒跑完 ⇒ 不提醒
      f6(false, true, null, 'server-missing', true, { serverStage: 'subscribe-failed' }), // 跑完仍失敗 ⇒ 提醒
      f6(false, true, null, 'server-missing', true, { serverStage: 'server-disabled' }),  // 伺服器沒開推播 ⇒ 不提醒
      f6(false, true, null, 'ios', false, null),                                    // ios ⇒ 不必等登記
      f6(false, true, { ok: false, text: 'x' }, 'on', true, { serverStage: 'ok' }), // 按了重新連線但失敗 ⇒ 留著
      f6(true, true, null, 'ios', true, null),                                      // ✕ 收起
      f6(false, false, null, 'ios', true, null),                                    // 沒有進行中的報名
      f6(false, true, null, 'on', true, { serverStage: 'ok' }),                     // 正常
      f6(false, true, { ok: false, neutral: true, text: 'x' }, 'on', true, { serverStage: 'ok' }),   // 節流不是故障（複審 P3-d）
      f6(false, true, { ok: false, text: 'x' }, 'on', true, { serverStage: 'server-disabled' }),   // 伺服器沒開推播（複審 P3-c）
    ];
  } else r.B6 = MISSING;
  return r;
}

// ── 伺服器：抽 v179 區塊、假 web-push ──
function pushBlock(src) {
  const a = src.indexOf('  // >>> v179-push-yield\n'), b = src.indexOf('  // <<< v179-push-yield\n');
  return a >= 0 && b > a ? src.slice(a, b) : null;
}
const tick = () => new Promise((r) => setImmediate(r));
async function serverChecks(src) {
  const r = {};
  const code = pushBlock(src);
  if (!code) return { C1: MISSING, C2: MISSING, C3: MISSING, C4: MISSING };
  const outcomes = [201, 201, 410, 404, 403, 'timeout'];
  let i = 0;
  const fake = {
    sendNotification(sub) {
      const o = outcomes[i++ % outcomes.length];
      if (typeof o === 'number' && o < 300) return Promise.resolve({ statusCode: o, tag: sub.id });
      const e = o === 'timeout' ? new Error('Socket timeout') : Object.assign(new Error('push fail ' + o), { statusCode: o });
      return Promise.reject(e);
    },
  };
  const logs = [];
  const timers = [];
  const realSI = globalThis.setInterval;
  globalThis.setInterval = (f, ms) => { const t = realSI(f, ms); const rec = { ms, unref: false }; const u = t.unref.bind(t); t.unref = () => { rec.unref = true; return u(); }; timers.push(rec); return t; };
  try {
    const req = (n) => { if (n !== 'web-push') throw new Error('no require'); return fake; };
    const f = new Function('require', 'console', `'use strict'; return (async () => { ${code}\n })();`);
    await f(req, { log: (...a) => logs.push(a.join(' ')), warn: (...a) => logs.push('WARN ' + a.join(' ')) });
    for (let k = 0; k < 5; k++) await tick();
  } finally { globalThis.setInterval = realSI; }
  const q = fake.__ptcgPushQueue;
  const res = await Promise.allSettled([0, 1, 2, 3, 4, 5].map((k) => fake.sendNotification({ id: k }, 'x')));
  for (let k = 0; k < 10; k++) await tick();
  r.C3 = res.map((x) => (x.status === 'fulfilled' ? 'ok:' + x.value.tag : 'err:' + (x.reason.statusCode || x.reason.message))).join(',');
  const t = q && typeof q.tally === 'function' ? q.tally() : MISSING;
  r.C1 = t === MISSING ? MISSING : { n: t.n, ok: t.ok, gone: t.gone, other: JSON.stringify(t.other) };
  if (q && typeof q.flushTally === 'function') {
    const before = logs.length; q.flushTally(); const line = logs.slice(before).join('|');
    const after = q.tally(); const b2 = logs.length; q.flushTally(); const again = logs.length - b2;
    r.C2 = { line, reset: after.n === 0 && after.ok === 0 && after.gone === 0 && Object.keys(after.other).length === 0, again };
  } else r.C2 = MISSING;
  const statsT = timers.find((x) => x.ms === 60000);
  r.C4 = { timer: !!statsT, unref: !!(statsT && statsT.unref), db: /TPUSH|db\.collection|\.find\(|updateOne|deleteOne/.test((code.match(/\/\/ >>> v189-push-stats[\s\S]*?\/\/ <<< v189-push-stats/g) || []).join('\n')) };
  return r;
}

const LABEL = {
  A1: '★★★ A1 開關開、權限允許但最近一次登記不是成功 ⇒ server-missing（含從沒登記過）',
  A2: '★ A2 正對照：登記成功 ⇒ on；狀態尚未讀到 ⇒ on',
  A3: '★ A3 正對照：ios／blocked／off 判斷順序不變',
  A4: '★★★ A4 開關記著開但權限被撤銷（default）⇒ off，不是運作中（複審 P3-a）',
  B1: '★★★ B1 有進行中的報名：已報名、沒棄賽、沒結束才算',
  B2: '★★★ B2 大廳提醒在賽事清單正上方、條件正確、可收起、按鈕接既有流程',
  B3: '★★★ B3 說明只有一份（NOTIFY_HELP），個人資料分頁共用、每種非 on 狀態都有說明',
  B4: '★★ B4 新增程式不直接打伺服器',
  B5: '★★★ B5 大廳會讀診斷、自動登記結束才算「試過」、節流有專屬訊息',
  B6: '★★★ B6 提醒判準：登記跑完才提醒、伺服器沒開推播不提醒、測試失敗留著、可收起',
  C1: '★★★ C1 伺服器統計：成功／失效清除（404、410）／其他失敗分開計數',
  C2: '★★★ C2 彙整一行 log 後歸零；沒送過不印',
  C3: '★ C3 正對照：推播結果原封轉交給呼叫端',
  C4: '★★ C4 統計計時器 60 秒、unref、不碰資料庫',
};
const judge = (r) => ({
  A1: Array.isArray(r.A1) && r.A1.every((x) => x === 'server-missing'),
  A2: Array.isArray(r.A2) && r.A2[0] === 'on' && r.A2[1] === 'on',
  A3: Array.isArray(r.A3) && r.A3.join(',') === 'ios,blocked,off',
  A4: r.A4 === 'off',
  B1: Array.isArray(r.B1) && r.B1.join(',') === 'true,false,false,false,false,false,true',
  B2: !!r.B2 && Object.values(r.B2).every((v) => v === true),
  B3: r.B3 !== MISSING && r.B3.keys === 'blocked,ios,off,server-missing,unsupported' && r.B3.dup === 0 && r.B3.profileUses === true,
  B4: r.B4.len > 500 && r.B4.net === false,
  B5: !!r.B5 && r.B5.effect && r.B5.tried && r.B5.throttled && r.B5.fixBtn,
  B6: Array.isArray(r.B6) && r.B6.join(',') === 'false,true,false,true,true,false,false,false,false,false',
  C1: r.C1 !== MISSING && r.C1.n === 6 && r.C1.ok === 2 && r.C1.gone === 2 && r.C1.other === JSON.stringify({ 403: 1, timeout: 1 }),
  C2: r.C2 !== MISSING && /送出 6、成功 2、失效訂閱清除（404\/410）2、其他失敗 403×1 timeout×1/.test(r.C2.line) && r.C2.reset === true && r.C2.again === 0,
  C3: r.C3 === 'ok:0,ok:1,err:410,err:404,err:403,err:Socket timeout',
  C4: r.C4 !== MISSING && r.C4.timer && r.C4.unref && r.C4.db === false,
});
const POSITIVE = ['A2', 'A3', 'C3'];

const PGS = rd(PG), SAPS = rd(SAP);
const H = { ...clientChecks(PGS), ...(await serverChecks(SAPS)) }, J = judge(H);
console.log('【A／B／C】');
for (const k of Object.keys(LABEL)) ok(LABEL[k], J[k], JSON.stringify(H[k]));
{
  const pkg = readFileSync(join(ROOT, 'package.json'), 'utf8');
  ok('D1 本檔在 npm test chain 裡恰好一次', (pkg.match(/test-v6674-push-readiness\.mjs/g) || []).length === 1);
}
console.log('\n【H】HEAD-FAIL');
if (hasBaseCommit(ROOT, BASE_SHA)) {
  const bp = readBaseBlob(ROOT, BASE_SHA, PG).out.replace(/\r\n/g, '\n'), bs = readBaseBlob(ROOT, BASE_SHA, SAP).out.replace(/\r\n/g, '\n');
  let B;
  try { B = { ...clientChecks(bp), ...(await serverChecks(bs)) }; } catch (e) { B = null; ok('[H] BASE 可執行', false, e?.message); }
  if (B) {
    const BJ = judge(B), reds = [];
    for (const k of Object.keys(LABEL)) {
      if (POSITIVE.includes(k)) ok(`★[H 正對照] v6.673：${k} 綠`, BJ[k] === true, JSON.stringify(B[k]));
      else if (['A1', 'A4', 'B2', 'B3', 'B5', 'B6', 'C1', 'C2'].includes(k)) { ok(`★★★[H] v6.673：${k} 紅`, BJ[k] === false, JSON.stringify(B[k])); if (!BJ[k]) reds.push(k); }
      else if (!BJ[k]) reds.push(k);
    }
    console.log('  （BASE 紅：' + reds.join(' ') + '）');
  }
} else shallowSkip('v6674 H', '需要 v6.673 commit');

console.log(`\n=== v6.674 推播登記提醒＋伺服器推播統計：${pass} PASS, ${fail} FAIL ===`);
process.exit(fail ? 1 : 0);
