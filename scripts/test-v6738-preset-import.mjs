#!/usr/bin/env node
// ⭐v6.738（hidden，admin）預設牌組匯入兩件事（站長 2026-12-20）：
//   1 牌組編輯器「匯出文字」的格式（張數 卡名 卡包 卡號）貼進 admin 被擋「第 8 行有多個版本」：
//     同一個「卡名＋卡包＋卡號」官網有好幾個 id（謝米 M2a 012/193 ×3、裁判 MC 711/742 ×2、基本【鋼】能量 MC MET ×2），卡面完全相同
//     ⇒ parsePresetText 固定取數字最小的 id，不再擋（只寫卡名、真的對到不同卡包的版本仍然擋）
//   2 admin 預組分頁加「官網牌組代碼」：用玩家端同一支 /api/decode-tw-deck 解碼，轉成「張數 卡名 #ID」填進文字框，合法性交給伺服器預覽
// HEAD-FAIL：v6.737 的 parsePresetText 對站長那份牌表丟「第 8 行有多個版本」；admin 沒有官網代碼按鈕。
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const scratch = mkdtempSync(join(tmpdir(), 'v6738-'));
process.on('exit', () => { try { rmSync(scratch, { recursive: true, force: true }); } catch { /* noop */ } });
let pass = 0, fail = 0; const fails = [];
const t = (name, fn) => { try { fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + e.message); fail++; fails.push(name); } };

const out = join(scratch, 'api.cjs');
await build({ stdin: { contents: "export * from './src/lib/decks/managed-presets';", resolveDir: ROOT }, outfile: out, bundle: true, platform: 'node', format: 'cjs', alias: { $lib: join(ROOT, 'src/lib') }, logLevel: 'silent' });
const api = createRequire(import.meta.url)(out);
const pool = new Map();
for (const s of JSON.parse(readFileSync(join(ROOT, 'static/cards/index.json'), 'utf8'))) for (const c of JSON.parse(readFileSync(join(ROOT, 'static/cards', s.code + '.json'), 'utf8'))) pool.set(String(c.id), c);

// 站長 2026-12-20 貼進 admin 的原文（牌組編輯器匯出文字的格式）
const TEXT = `2 巨金怪 M4 059/083
3 利歐路 SVM 064/175
4 金屬怪 SV5M 047/071
1 超級大嘴娃ex M1L 046/063
1 超級盔甲鳥ex M3 054/080
2 超級路卡利歐Zex M-P-J 245/M-P
2 蓋諾賽克特ex M2a 119/193
1 謝米 M2a 012/193
4 鐵啞鈴 SV5M 046/071
4 好友寶芬 SV5K 063/071
1 能量回收器 M2a 147/193
4 高級球 MBD 014/022
1 英雄斗篷 SV5M 064/071
1 氣球 M2a 165/193
2 小剛的發掘 SV9 096/100
2 火箭隊的拉姆達 M2a 179/193
2 老大的指令 MBD 020/022
1 空手道王的演練 MC 704/742
2 莉莉艾的決意 M1L 062/063
1 裁判 MC 711/742
2 滿充的體貼 M1S 060/063
2 引力山岳 SV8 106/106
15 基本【鋼】能量 MC MET`;

console.log('1 同一張印刷有多個 id');
t('1a 前提：謝米 M2a 012/193、裁判 MC 711/742、基本【鋼】能量 MC MET 在卡庫裡真的各有 2 個以上 id', () => {
  const n = (name, sc, cn) => [...pool.values()].filter((c) => c.name === name && c.setCode === sc && c.collectorNumber === cn).length;
  assert.ok(n('謝米', 'M2a', '012/193') >= 2 && n('裁判', 'MC', '711/742') >= 2 && n('基本【鋼】能量', 'MC', 'MET') >= 2);
});
t('1b 站長那份牌表整份通過（60 張、23 種），同一份貼兩次結果完全相同', () => {
  const d1 = api.parsePresetText('超級路卡利歐Z', TEXT, pool), d2 = api.parsePresetText('超級路卡利歐Z', TEXT, pool);
  assert.equal(d1.entries.reduce((s, e) => s + e.count, 0), 60);
  assert.equal(d1.entries.length, 23);
  assert.deepEqual(d1.entries, d2.entries);
});
t('1c 多個 id 時取數字最小的那個', () => {
  const d = api.parsePresetText('t', TEXT, pool);
  for (const [name, sc, cn] of [['謝米', 'M2a', '012/193'], ['裁判', 'MC', '711/742'], ['基本【鋼】能量', 'MC', 'MET']]) {
    const ids = [...pool.values()].filter((c) => c.name === name && c.setCode === sc && c.collectorNumber === cn).map((c) => Number(c.id));
    assert.ok(d.entries.some((e) => Number(e.cardId) === Math.min(...ids)), name);
  }
});
t('1d 只寫卡名、對到不同卡包的版本 ⇒ 仍然擋（真的有歧義）', () => {
  assert.throws(() => api.parsePresetText('t', TEXT.replace('1 謝米 M2a 012/193', '1 謝米'), pool), /第 8 行有多個版本/);
});
t('1e 卡號打錯 ⇒ 仍然擋（不會因為放寬而亂對）', () => {
  assert.throws(() => api.parsePresetText('t', TEXT.replace('1 謝米 M2a 012/193', '1 謝米 M2a 999/193'), pool), /第 8 行找不到精確卡片/);
});

t('1f 下架卡：同鍵有下架卡時一定選替代卡（M-P-J 卡號 103/M-P：18560 而不是下架的 18965）；#下架ID 會換成替代卡', () => {
  const c = pool.get('18560'); assert.ok(c && pool.get('18965'), '前提：兩張都在卡庫');
  const line = (l) => TEXT.replace('1 謝米 M2a 012/193', l);
  const d = api.parsePresetText('t', line(`1 ${c.name} ${c.setCode} ${c.collectorNumber}`), pool);
  assert.ok(d.entries.some((e) => e.cardId === '18560') && !d.entries.some((e) => e.cardId === '18965'));
});
t('1g 證明是「排除下架卡」不是靠 id 大小的巧合：造一個下架卡 id 比較小的假卡池，仍選替代卡', () => {
  const fake = new Map(pool);
  const hidden = pool.get('18965'), keep = pool.get('18560');
  fake.delete('18965'); fake.set('1', { ...hidden, id: '1' });   // id 1 很小、但不在下架表 ⇒ 會被選（正對照）
  const line = TEXT.replace('1 謝米 M2a 012/193', `1 ${keep.name} ${keep.setCode} ${keep.collectorNumber}`);
  assert.ok(api.parsePresetText('t', line, fake).entries.some((e) => e.cardId === '1'), '正對照：不是下架卡的小 id 會被選');
  // 下架的 18965 留著；把替代卡換成 id 更大的 99999 ⇒ 下架卡反而是最小的，仍必須選 99999
  const fake2 = new Map(pool); fake2.delete('18560'); fake2.set('99999', { ...keep, id: '99999' });
  assert.ok(api.parsePresetText('t', line, fake2).entries.some((e) => e.cardId === '99999'), '必須排除下架卡');
});
t('1h #ID 對不到時說清楚原因：本站沒有這個 ID／卡名不一樣', () => {
  assert.throws(() => api.parsePresetText('t', TEXT.replace('1 謝米 M2a 012/193', '1 謝米 #99999999'), pool), /本站卡庫沒有 #99999999/);
  assert.throws(() => api.parsePresetText('t', TEXT.replace('1 謝米 M2a 012/193', '1 錯名 #14672'), pool), /#14672 在本站的卡名是「謝米」/);
});

console.log('2 admin 官網代碼');
const html = readFileSync(join(ROOT, 'oracle-admin/admin.html'), 'utf8').replace(/\r\n/g, '\n');
const fnSrc = (name) => { const i = html.indexOf('function ' + name + '('); if (i < 0) return null; let d = 0, j = html.indexOf('{', i); for (let k = j; k < html.length; k++) { if (html[k] === '{') d++; else if (html[k] === '}' && --d === 0) return html.slice(i, k + 1); } return null; };
t('2a 預組分頁有官網代碼輸入框與按鈕，按鈕呼叫 presetFromTwCode，解碼走玩家端同一支 /api/decode-tw-deck', () => {
  assert.ok(html.includes('id="preset-twcode"') && html.includes('onclick="presetFromTwCode()"'));
  assert.ok(/window\.presetFromTwCode = async function\(\) \{[\s\S]{0,1200}fetch\('\/api\/decode-tw-deck\/' \+ code\)/.test(html));
  assert.ok(/btn\.disabled = true[\s\S]{0,1500}finally \{ presetAdminBusy = false; if \(btn\) \{ btn\.disabled = false/.test(html), '讀取中要停用按鈕、結束一定恢復');
});
t('2b 解碼結果轉牌表文字：有 ID 用 #ID、沒有退回卡包卡號、都沒有只寫卡名；轉出來的文字伺服器解析得了', () => {
  const src = fnSrc('presetTextFromTwEntries'); assert.ok(src, '找不到 presetTextFromTwEntries');
  const f = new Function(src + '; return presetTextFromTwEntries;')();
  assert.equal(f([{ cardId: '14672', name: '謝米', count: 1 }, { cardId: null, name: '裁判', setCode: 'MC', collectorNumber: '711/742', count: 1 }, { name: '奇怪的卡', count: 2 }]),
    '1 謝米 #14672\n1 裁判 MC 711/742\n2 奇怪的卡');
  // 用站長那份牌表當官網回傳（每種卡取解析後的 id）⇒ 轉成文字再餵伺服器解析器，要得到同一副牌
  const d = api.parsePresetText('t', TEXT, pool);
  const entries = d.entries.map((e) => ({ cardId: e.cardId, name: pool.get(e.cardId).name, count: e.count }));
  assert.deepEqual(api.parsePresetText('t', f(entries), pool).entries, d.entries);
});

t('2c admin 寫死的傳說競技場 id 與中央清單 TWO_CARD_STADIUM_LEFT_IDS 一致（新增傳說卡時要一起改）', () => {
  const shared = readFileSync(join(ROOT, 'src/lib/game/effects/_shared.ts'), 'utf8');
  const m = shared.match(/TWO_CARD_STADIUM_LEFT_IDS[^=]*=\s*new Set(?:<[^>]*>)?\(\s*\[([^\]]*)\]/);
  assert.ok(m, '找不到中央清單');
  const central = [...m[1].matchAll(/'(\d+)'/g)].map((x) => x[1]).sort();
  const adm = html.match(/\['(\d+)', '(\d+)', '(\d+)'\]\.includes\(String\(e\.cardId\)\)/);
  assert.ok(adm, '找不到 admin 的清單');
  assert.deepEqual(adm.slice(1).sort(), central);
});
t('1i 用下架 id 加錯卡名 ⇒ 訊息寫的是使用者打的 id（並註明本站對應）', () => {
  assert.throws(() => api.parsePresetText('t', TEXT.replace('1 謝米 M2a 012/193', '1 錯名 #18965'), pool), /#18965（本站對應 #18560）在本站的卡名是/);
});

console.log(`\n${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAIL:\n  ' + fails.join('\n  ')); process.exit(1); }
