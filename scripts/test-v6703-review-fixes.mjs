#!/usr/bin/env node
// ⭐ v6.703 —— Claude（Opus 5.5）審查 sol 6.2 候選 e35f8f1d 後的補修守衛。
//
// 站長裁定（2026-12-08）：
//   ① 一招同時打對手多隻，判定（屬性、HP、減傷、弱點、免疫）一律看「出招當下」的場面（同時）。
//   ② 幻影奇襲、飛來橫禍、惡作劇之手、詛咒水滴這種一次放好幾個指示物到多隻的招式，比照 ①。
//   ③ 同批裡屬性來源先昏厥、受益者因最大 HP 下降而昏厥 ⇒ **不算**「受到對手招式的傷害而昏厥」，
//      屬系統昏厥（只給基本獎賞；古舊能量、影藏、無限之影、潛者捕捉、復仇類都不生效）。
//
// 本守衛涵蓋：
//   R1／R2 裁定 ③（廣域爆破、飛來橫禍）＋ 釘住 HP 判定用同批場面（審查突變 M11）
//   R3 古舊能量「每場一次」寫入當下狀態，不讀同批場面（審查突變 M8）
//   R4 惡作劇之手／詛咒水滴：放置順序不影響結果（審查 P2-1；裁定 ②）
//   R5 借招讀被借的卡面：皮卡丘ex｜打雷 M6a 200／SVM 220（審查 P2-2，PRE）
//   R6 借招讀被借的卡面：皮卡丘ex｜十萬伏特 M6a 丟光能量、無效果版不丟（審查 P2-2，POST）
//   R7 借招讀被借的卡面：「選能量丟棄」族（registerSelfDiscardMultiply）的 PRE，用合成印刷證明（審查 P2-2）
//   R9 油之機關槍分配順序不影響結果（Claude 複審 P2-A，裁定①②）
//   R10 借來的 POST 結束後不留 _activeCopySource（複審 P3-5 N1）
//   R8 同上：v3700 自傷族（SELF_HIT_V370）的 PRE（目前卡池這兩族都沒有傷害不同的同名印刷，不用合成印刷的話「不轉傳」的突變會等價存活）
//
// HEAD-FAIL：node scripts/test-v6703-review-fixes.mjs --src-base <sha>（逐條列紅綠，不整支 throw；Rule 41）
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const bi = process.argv.indexOf('--src-base');
const base = bi === -1 ? null : process.argv[bi + 1];
if (base && !hasBaseCommit(ROOT, base)) { shallowSkip('v6.703 審查補修 HEAD-FAIL', base); process.exit(0); }
let SRCROOT = ROOT, TMP = null;
if (base) {
  TMP = mkdtempSync(join(tmpdir(), 'v6703rf-'));
  execSync(`git -C "${ROOT}" archive ${base} src | tar -x -C "${TMP}"`);
  symlinkSync(join(ROOT, 'node_modules'), join(TMP, 'node_modules'));
  SRCROOT = TMP;
}
const tag = '.x6703rf-' + process.pid;
const S = join(SRCROOT, tag + '-s.js'), O = join(SRCROOT, tag + '-o.mjs');
process.on('exit', () => { for (const p of [S, O]) { try { unlinkSync(p); } catch {} } if (TMP) { try { rmSync(TMP, { recursive: true, force: true }); } catch {} } });
writeFileSync(S, 'export const base="";export const assets="";');
await build({ entryPoints: [join(SRCROOT, 'src/lib/game/engine.ts')], outfile: O, bundle: true, format: 'esm', platform: 'node', target: 'node20',
  alias: { '$lib': join(SRCROOT, 'src/lib'), '$app/paths': S }, logLevel: 'error' });
const { applyAction } = await import(pathToFileURL(O).href);

const dir = join(ROOT, 'static/cards');
const cards = new Map();
const live = new Set(JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')).map((c) => c.code + '.json'));
for (const f of readdirSync(dir)) { if (!live.has(f)) continue; for (const c of JSON.parse(readFileSync(join(dir, f), 'utf8'))) cards.set(String(c.id), c); }
const want = (name, p = () => true) => { const c = [...cards.values()].find((c) => c.name === name && p(c)); assert.ok(c, '缺卡 ' + name); return String(c.id); };
let seq = 0;
const inst = (id, f = {}) => ({ iid: 'i' + (++seq), cardId: id, damage: 0, energyAttached: [], ...f });
const low = (id, hpLeft, f = {}) => inst(id, { damage: cards.get(id).hp - hpLeft, ...f });
const blank = want('尾立', (c) => c.supertype === 'Pokemon' && !c.abilities?.length);
const mkPlayer = (active, bench) => ({ name: 'P', active, bench, hand: [], deck: [inst(blank), inst(blank)], discard: [],
  prizes: Array.from({ length: 6 }, () => inst(blank)), supportUsed: false });
const battle = (a, d, bench, stadium) => ({ phase: 'playing', turnPhase: 'main', activePlayerIndex: 0, firstPlayerIdx: 0, turn: 4,
  isFirstTurn: false, setupDone: [true, true], log: [], pendingSelection: null, activeStadium: stadium ? inst(stadium) : undefined,
  players: [mkPlayer(a, []), mkPlayer(d, bench)] });
const logText = (s) => s.log.map((l) => l.message ?? l.text ?? String(l)).join('\n');
const E = (t) => want('基本【' + t + '】能量');
const atkIdx = (id, name) => cards.get(id).attacks.findIndex((a) => a.name === name);
const has = (n) => (c) => c.abilities?.some((a) => a.name === n);

const salamence = want('暴飛龍ex', (c) => c.attacks?.some((a) => a.name === '廣域爆破'));
const kecleon = want('變隱龍', has('同步之軀'));
const chili = want('狠辣椒ex', has('雙重屬性'));
const boost = want('增強【草】能量'), ancient = want('古舊能量'), hardRock = want('硬岩【鬥】能量');
const flutter = want('振翼髮', (c) => c.attacks?.some((a) => a.name === '飛來橫禍'));
const grassBasic = String([...cards.values()].find((c) => c.supertype === 'Pokemon' && c.pokemonType === 'Grass' && c.stage === 'Basic'
  && !c.abilities?.length && !/ex$/.test(c.name) && ['H', 'I', 'J'].includes(c.regulationMark)).id);
const riolu = want('利歐路', (c) => ['H', 'I', 'J'].includes(c.regulationMark) && c.pokemonType === 'Fighting');
const mimik = want('謎擬Ｑex', (c) => c.attacks?.some((a) => a.name === '惡作劇之手'));
const sinistcha = want('來悲粗茶', (c) => c.attacks?.some((a) => a.name === '詛咒水滴'));
const clefable = want('皮可西', (c) => c.attacks?.[0]?.name === '揮指');
const dragon = want('暴飛龍ex');

const results = [];
const T = (n, fn) => { try { fn(); results.push([n, true]); console.log('PASS ' + n); } catch (e) { results.push([n, false]); console.log('FAIL ' + n + '\n      ' + (e?.message ?? e)); } };
const spread = (bench) => {
  const a = inst(salamence, { energyAttached: [inst(E('火')), inst(E('火')), inst(E('火'))] });
  return applyAction(battle(a, inst(blank), bench, null), { type: 'ATTACK', attackIndex: atkIdx(salamence, '廣域爆破') }, cards);
};

T('R1 裁定③：同批屬性來源先昏厥 ⇒ 變隱龍的最大 HP 下降而昏厥＝系統昏厥（基本 1 張、古舊能量不生效、不消耗）', () => {
  // 變隱龍靠同批的狠辣椒ex 取得【草】⇒ 增強【草】能量 +20（出招當下 HP 100）；狠辣椒ex 昏厥後 HP 80 < 傷害 90
  const k = low(kecleon, 40, { energyAttached: [inst(boost), inst(ancient)] });
  const out = spread([low(chili, 20), k]);
  assert.equal(out.players[1].bench.length, 0, '兩隻都應昏厥');
  assert.match(logText(out), /系統昏厥檢查：.*變隱龍/, '變隱龍不是走系統昏厥');
  assert.doesNotMatch(logText(out), /古舊能量/, '古舊能量不該生效');
  assert.ok(!(out.ancientEnergyMinusOneUsed ?? []).some(Boolean), '古舊能量的每場一次被消耗了：' + JSON.stringify(out.ancientEnergyMinusOneUsed));
  assert.equal(out.players[0].prizes.length, 3, '攻方應拿 2（狠辣椒ex）＋1（系統昏厥基本）張');
});
T('R2 裁定②③：飛來橫禍同批放指示物 ⇒ HP 看放置前場面（不當場昏厥），之後系統昏厥', () => {
  const a = inst(flutter, { energyAttached: [inst(E('超')), inst(E('火')), inst(E('火'))] });
  const k = inst(kecleon, { damage: cards.get(kecleon).hp - 10, energyAttached: [inst(boost)] });
  const prov = low(grassBasic, 10);
  let out = applyAction(battle(a, inst(dragon), [prov, k], null), { type: 'ATTACK', attackIndex: atkIdx(flutter, '飛來橫禍') }, cards);
  out = applyAction(out, { type: 'RESOLVE_SELECTION', selectedIids: [prov.iid, k.iid] }, cards);
  assert.equal(out.players[1].bench.length, 0, '兩隻都應昏厥');
  assert.match(logText(out), /系統昏厥檢查：.*變隱龍/, '變隱龍被當場判昏厥（HP 讀到放置後的場面）');
});
T('R3 古舊能量「每場一次」寫入當下狀態：同批兩隻附古舊能量昏厥，只有第一隻 -1', () => {
  const out = spread([low(riolu, 30, { energyAttached: [inst(ancient)] }), low(riolu, 30, { energyAttached: [inst(ancient)] })]);
  assert.equal(out.players[1].bench.length, 0);
  assert.equal(out.players[0].prizes.length, 5, '攻方應拿 0＋1 張（只有第一隻 -1）');
});
T('R4 裁定②：惡作劇之手／詛咒水滴放置順序不影響免疫判定（硬岩【鬥】能量的【鬥】來自同批的利歐路）', () => {
  const out = [];
  for (const [atk, name, energ, mk] of [
    [mimik, '惡作劇之手', [E('超'), E('超')], (p, k) => [p, k]],
    [sinistcha, '詛咒水滴', [E('草')], (p, k) => [p, k, k, k]],
  ]) for (const reverse of [false, true]) {
    const a = inst(atk, { energyAttached: energ.map((e) => inst(e)) });
    const k = inst(kecleon, { energyAttached: [inst(hardRock)] });
    const p = low(riolu, 10);
    let s = applyAction(battle(a, inst(dragon), [p, k], null), { type: 'ATTACK', attackIndex: atkIdx(atk, name) }, cards);
    assert.ok(s.pendingSelection, name + ' 沒開放置視窗');
    let sel = mk(p.iid, k.iid); if (reverse) sel = sel.reverse();
    s = applyAction(s, { type: 'RESOLVE_SELECTION', selectedIids: sel }, cards);
    out.push(`${name}${reverse ? '反' : '正'}=${s.players[1].bench.find((b) => b.iid === k.iid)?.damage}`);
  }
  assert.deepEqual(out, ['惡作劇之手正=0', '惡作劇之手反=0', '詛咒水滴正=0', '詛咒水滴反=0'], out.join(' '));
  // 正對照（複審 P3-5 N7：四個都是 0，「完全沒放」也會綠）：同一隻變隱龍沒附硬岩能量 ⇒ 真的被放上指示物
  const a = inst(mimik, { energyAttached: [inst(E('超')), inst(E('超'))] });
  const k = inst(kecleon), p = low(riolu, 10);
  let s = applyAction(battle(a, inst(dragon), [p, k], null), { type: 'ATTACK', attackIndex: atkIdx(mimik, '惡作劇之手') }, cards);
  s = applyAction(s, { type: 'RESOLVE_SELECTION', selectedIids: [p.iid, k.iid] }, cards);
  assert.equal(s.players[1].bench.find((b) => b.iid === k.iid)?.damage, 30, '正對照：沒附硬岩能量應被放 30');
  assert.ok(!s.players[1].bench.some((b) => b.iid === p.iid), '正對照：利歐路應昏厥');
});
const pikaWith = (atkName, pred) => [...cards.values()].filter((c) => c.name === '皮卡丘ex' && c.attacks?.some((a) => a.name === atkName && pred(a)));
const borrow = (pika, atkName) => {
  const a = inst(clefable, { energyAttached: [inst(E('超')), inst(E('超'))] });
  const d = inst(String(pika.id));
  return { a, out: applyAction(battle(a, d, [], null), { type: 'ATTACK', attackIndex: 0, copyAttackChoice: { pokeIid: d.iid, attackIndex: pika.attacks.findIndex((x) => x.name === atkName) } }, cards) };
};
T('R5 揮指借皮卡丘ex｜打雷：讀被借的那一張卡面（200 版 → 200；220 版 → 220）', () => {
  const p200 = pikaWith('打雷', (a) => a.damage === '200')[0], p220 = pikaWith('打雷', (a) => a.damage === '220')[0];
  assert.ok(p200 && p220, '找不到兩種打雷');
  const dmg = (p) => Number((logText(borrow(p, '打雷').out).match(/揮指」，造成 (\d+) 點傷害/) || [])[1]);
  assert.equal(dmg(p200), 200);
  assert.equal(dmg(p220), 220, '正對照');
});
T('R6 揮指借皮卡丘ex｜十萬伏特：要丟光能量的版本會丟、沒有效果的版本不丟（POST 讀被借的卡面）', () => {
  const pDis = pikaWith('十萬伏特', (a) => /能量卡全部丟棄/.test(a.effect ?? ''))[0];
  const pNone = pikaWith('十萬伏特', (a) => !(a.effect ?? '').trim())[0];
  assert.ok(pDis && pNone, '找不到兩種十萬伏特');
  const left = (p) => { const r = borrow(p, '十萬伏特'); return r.out.players[0].active?.energyAttached?.length; };
  assert.equal(left(pDis), 0, '借到要丟光能量的版本卻沒丟');
  assert.equal(left(pNone), 2, '正對照：無效果版不丟');
});
T('R7 揮指借「選能量丟棄」族（超夢｜精神驅動）：PRE 讀被借的卡面（合成印刷 150 → 150；原印刷 → 原值）', () => {
  // 目前卡池裡這一族沒有「同名同招、傷害不同」的印刷 ⇒ 用合成印刷證明 registerSelfDiscardMultiply 的 PRE 有轉傳 sourceAttack
  const orig = cards.get(want('超夢', (c) => c.attacks?.some((a) => a.name === '精神驅動')));
  const ai = orig.attacks.findIndex((a) => a.name === '精神驅動');
  const fakeId = '__v6703_fake_mewtwo';
  cards.set(fakeId, { ...orig, id: fakeId, attacks: orig.attacks.map((a, i) => (i === ai ? { ...a, damage: '150' } : a)) });
  try {
    const run = (id) => {
      const a = inst(clefable, { energyAttached: [inst(E('超')), inst(E('超'))] });
      const d = inst(id);
      let s = applyAction(battle(a, d, [], null), { type: 'ATTACK', attackIndex: 0, copyAttackChoice: { pokeIid: d.iid, attackIndex: ai } }, cards);
      for (let i = 0; i < 3 && s.pendingSelection; i++) {
        const v = s.pendingSelection.params?.validIids ?? a.energyAttached.map((e) => e.iid);
        s = applyAction(s, { type: 'RESOLVE_SELECTION', selectedIids: v.slice(0, s.pendingSelection.maxCount ?? 1) }, cards);
      }
      return Number((logText(s).match(/揮指」，造成 (\d+) 點傷害/) || [])[1]);
    };
    const origDmg = Number(orig.attacks[ai].damage);
    assert.equal(run(fakeId), 150, '借合成印刷卻沒讀到它的 150');
    assert.equal(run(String(orig.id)), origDmg, '正對照：原印刷 ' + origDmg);
  } finally { cards.delete(fakeId); }
});
T('R8 揮指借「自傷」族（摩托蜥｜突擊，v3700 SELF_HIT_V370）：PRE 讀被借的卡面（合成印刷 150 → 150；原印刷 → 原值）', () => {
  const orig = cards.get(want('摩托蜥', (c) => c.attacks?.some((a) => a.name === '突擊')));
  const ai = orig.attacks.findIndex((a) => a.name === '突擊');
  const fakeId = '__v6703_fake_cyclizar';
  cards.set(fakeId, { ...orig, id: fakeId, attacks: orig.attacks.map((a, i) => (i === ai ? { ...a, damage: '150' } : a)) });
  try {
    const run = (id) => {
      const a = inst(clefable, { energyAttached: [inst(E('超')), inst(E('超'))] });
      const d = inst(id);
      const s = applyAction(battle(a, d, [], null), { type: 'ATTACK', attackIndex: 0, copyAttackChoice: { pokeIid: d.iid, attackIndex: ai } }, cards);
      return Number((logText(s).match(/揮指」，造成 (\d+) 點傷害/) || [])[1]);
    };
    assert.equal(run(fakeId), 150, '借合成印刷卻沒讀到它的 150');
    assert.equal(run(String(orig.id)), Number(orig.attacks[ai].damage), '正對照');
  } finally { cards.delete(fakeId); }
});
T('S1 對外更新紀錄的內文不可以是程式的清單字面（sol 版把 [\'…\', \'…\'] 原樣寫進首頁）', () => {
  const home = base ? execSync(`git -C "${ROOT}" show ${base}:static/changelog.html`, { encoding: 'utf8', maxBuffer: 64 << 20 }) : readFileSync(join(ROOT, 'static/changelog.html'), 'utf8');
  const bodies = [...home.matchAll(/<div class="log-body"[^>]*>([\s\S]*?)<\/div>/g)].map((m) => m[1].trim());
  assert.ok(bodies.length >= 5, '只抓到 ' + bodies.length + ' 則內文，擷取壞了？');
  const bad = bodies.filter((b) => /^\[\s*['"]/.test(b));
  assert.deepEqual(bad.map((b) => b.slice(0, 30)), []);
  assert.ok(/^\[\s*['"]/.test("['a', 'b']"), '正對照');
});
T('R9 裁定①②：奧利瓦ex｜油之機關槍分配順序不影響結果（狠辣椒ex 先或變隱龍先，變隱龍都走系統昏厥、古舊能量不生效）', () => {
  const olive = want('奧利瓦ex', (c) => c.attacks?.some((a) => a.name === '油之機關槍'));
  const out = [];
  for (const kFirst of [false, true]) {
    const a = inst(olive, { energyAttached: Array.from({ length: 4 }, () => inst(E('草'))) });
    const ch = low(chili, 20), k = low(kecleon, 40, { energyAttached: [inst(boost), inst(ancient)] });
    let s = applyAction(battle(a, inst(blank), [ch, k], null), { type: 'ATTACK', attackIndex: atkIdx(olive, '油之機關槍') }, cards);
    assert.ok(s.pendingSelection, '油之機關槍沒開分配視窗');
    const sel = kFirst ? [k, k, ch, ch, ch, ch] : [ch, ch, ch, ch, k, k];
    s = applyAction(s, { type: 'RESOLVE_SELECTION', selectedIids: sel.map((x) => x.iid) }, cards);
    const sys = /系統昏厥檢查：[^\n]*變隱龍/.test(logText(s));
    out.push(`${kFirst ? '龍先' : '椒先'}:剩獎${s.players[0].prizes.length},系統昏厥${sys},古舊${/古舊能量/.test(logText(s))},備戰${s.players[1].bench.length}`);
  }
  assert.deepEqual(out, ['椒先:剩獎3,系統昏厥true,古舊false,備戰0', '龍先:剩獎3,系統昏厥true,古舊false,備戰0'], out.join(' ｜ '));
});
T('R10 借來的 POST 結束後不留 _activeCopySource（否則之後真皮卡丘ex 出十萬伏特會讀到舊的被借卡面）', () => {
  const pDis = pikaWith('十萬伏特', (a) => /能量卡全部丟棄/.test(a.effect ?? ''))[0];
  const { out } = borrow(pDis, '十萬伏特');
  assert.equal(out.players[0].active?.energyAttached?.length, 0, '前置：借到丟光能量的版本（POST 真的跑過）');
  assert.equal(out._activeCopySource, undefined, '借招結束仍殘留 ' + JSON.stringify(out._activeCopySource));
  assert.equal(out.pendingCopyAttackSources, undefined, '借招結束仍殘留 pendingCopyAttackSources');
});

const fails = results.filter((r) => !r[1]);
console.log(`\n${base ? `［HEAD-FAIL 對 ${base}］` : ''}${results.length - fails.length} PASS / ${fails.length} FAIL`);
if (base) {
  console.log('紅：' + fails.map((r) => r[0].split(' ')[0]).join('、'));
  console.log('綠：' + results.filter((r) => r[1]).map((r) => r[0].split(' ')[0]).join('、'));
  process.exit(0);
}
process.exit(fails.length ? 1 : 0);
