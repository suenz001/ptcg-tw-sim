// ⭐⭐⭐ v6.702 —— 多重屬性寶可夢在場上一律以「有效屬性」被所有屬性條件認定（站長 2026-12-08）
//
// 站長原話：擁有多重屬性的寶可夢（變隱龍｜同步之軀、托戈德瑪爾ex｜雙重屬性、狠辣椒ex｜雙重屬性…）
//   在場上應被所有符合屬性的效果認定（感應【超】能量、顫弦蠑螈｜惡棍衝天、桃歹郎ex｜支配鎖鏈、
//   阿杏的秘招、衝浪海灘、吉憲的熱血…），並要求「整體 audit、一勞永逸的收斂式中央管線」。
//
// 判準（PTCG RULES/PTCG_RULES.md 判例）：
//   ・§17.44.F 激動渦輪可以對備戰的狠辣椒ex 附基本【火】能量 ⇒ 場上＝有效屬性
//   ・感應【超】能量 Q&A：附在雙重屬性的小碎鑽也可以搜尋 ⇒ 場上＝有效屬性
//   ・§17.41.C 活力森林不能讓手牌的狠辣椒ex 進化 ⇒ 手牌／牌庫／棄牌＝印刷屬性
//   ・§17.45.D 多屬性只算一次（-50 不疊）
//   ・進階手冊 D-07 懲治獠牙「若對手的戰鬥寶可夢為【惡】寶可夢」⇒ 對手場上也用有效屬性
//
// 本守衛兩部分：
//   S 組（靜態分類）：src 內每一處讀 `.pokemonType` 的地方都必須在下方 CLASSIFIED 表裡登記用途；
//     「場上寶可夢的屬性」不得直讀印刷屬性（一律走 fieldPokemonHasType／getEffectivePokemonTypes）。
//     ⇒ 任何一處改回直讀、或日後新增一處未分類的直讀，這一組就紅（這也是每個收斂點的突變殺手）。
//   B 組（行為端，applyAction／中央函式實跑）：代表性消費點用多重屬性寶可夢實跑，每條都有正對照。
//
// HEAD-FAIL：node scripts/test-v6702-multitype-field-consumers.mjs --src-base <sha>
//   以該 commit 的 src 重新打包跑 B 組（逐條列紅綠，不整支 throw；Rule 41），S 組也對該版 src 掃描。
import { build } from 'esbuild';
import { readFileSync, readdirSync, writeFileSync, unlinkSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert';
import { stripCommentsBlankChecked } from './lib/strip-comments.mjs';
import { hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const argBase = (() => { const i = process.argv.indexOf('--src-base'); return i > 0 ? process.argv[i + 1] || 'b8ee5a97' : null; })();
let SRCROOT = ROOT, TMP = null;
if (argBase) {
  if (!hasBaseCommit(ROOT, argBase)) {
    shallowSkip('v6.702 HEAD-FAIL', argBase);
    process.exit(0);
  }
  TMP = mkdtempSync(join(tmpdir(), 'v6702-base-'));
  // Rule 40（v6.703）：相同 Git 歷史輸入，改用參數陣列避免 Windows shell 引號吞掉路徑。
  const archive = execFileSync('git', ['-C', ROOT, 'archive', '--format=tar', argBase, 'src'], { maxBuffer: 32 * 1024 ** 2 });
  execFileSync('tar', ['-x', '-f', '-', '-C', TMP], { input: archive });
  SRCROOT = TMP;
}
const tag = '.x6702-' + process.pid;
const S = join(SRCROOT, tag + '-s.js'), E = join(SRCROOT, tag + '-e.ts'), O = join(SRCROOT, tag + '-o.mjs');
process.on('exit', () => { for (const p of [S, E, O]) { try { unlinkSync(p); } catch {} } if (TMP) { try { rmSync(TMP, { recursive: true, force: true }); } catch {} } });
writeFileSync(S, 'export const base="";export const assets="";');
writeFileSync(E, "import * as ENG from './src/lib/game/engine';\nimport * as EFF from './src/lib/game/effects';\nexport { ENG, EFF };\n");
await build({ entryPoints: [E], outfile: O, bundle: true, format: 'esm', platform: 'node', target: 'node20', nodePaths: [join(ROOT, 'node_modules')],
  alias: { '$lib': join(SRCROOT, 'src/lib'), '$app/paths': S }, logLevel: 'error' });
const { ENG, EFF } = await import(pathToFileURL(O).href);

const dir = join(ROOT, 'static/cards');
const live = new Set(JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')).map((e) => e.code));
const pool = new Map();
for (const f of readdirSync(dir)) {
  if (!f.endsWith('.json') || f === 'index.json' || !live.has(f.slice(0, -5))) continue;
  for (const c of JSON.parse(readFileSync(join(dir, f), 'utf8'))) if (c?.id != null) pool.set(String(c.id), c);
}

let pass = 0, fail = 0;
const results = [];
const T = (n, fn) => {
  try { fn(); console.log('PASS ' + n); pass++; results.push([n, true]); }
  catch (e) { console.log('FAIL ' + n + '\n      ' + (e && e.message)); fail++; results.push([n, false]); }
};

// ───────── 卡片 ─────────
const HIJ = (c) => ['H', 'I', 'J'].includes(c.regulationMark);
const ab = (n) => (c) => c.abilities?.some((a) => a.name === n);
const findId = (name, pred) => { for (const [id, c] of pool) if (c.name === name && (!pred || pred(c))) return id; return null; };
const plainBasic = (type) => { for (const [id, c] of pool) if (c.supertype === 'Pokemon' && HIJ(c) && c.stage === 'Basic' && !c.evolvesFrom
  && !c.abilities?.length && c.pokemonType === type && !/ex$/.test(c.name) && (c.hp ?? 0) >= 60 && (c.hp ?? 0) <= 150) return id; return null; };
const KEC = findId('變隱龍', ab('同步之軀'));          // 印刷【無】；在場上＝印刷 ∪ 自己其他備戰寶可夢的有效屬性
const TOGE = findId('托戈德瑪爾ex', ab('雙重屬性'));   // 印刷【鋼】；在場上＝【雷】＋【鋼】
const TRACK = findId('鐵轍跡', ab('二重核心'));        // 印刷【鋼】；沒附驅勁能量 未來 ⇒ 只有【鋼】（正對照）
const DARK = plainBasic('Darkness'), WATER = plainBasic('Water'), DRAGON = plainBasic('Dragon'),
  FIRE = plainBasic('Fire'), PLAIN = plainBasic('Colorless');
const SURF = findId('衝浪海灘'), RASCAL = findId('顫弦蠑螈', ab('惡棍衝天')), MOMO = findId('桃歹郎ex', ab('支配鎖鏈'));
const AKYO = findId('阿杏的秘招'), BIRD = findId('花舞鳥ex', ab('激動渦輪')), CITRON = findId('希特隆的機智');
const SALT = findId('鹽石巨靈', ab('力之鹽')), SEAL = findId('白海獅', ab('厚脂肪')), RUINS = findId('險惡廢墟');
const BELL = findId('暗黑鈴'), METALLAB = findId('全金屬實驗室'), BUFFALO = findId('爆炸頭水牛', ab('捲牆'));
const PIPPI = findId('莉莉艾的皮皮ex', ab('妖精領域')), WATCH = findId('火箭隊的監視塔');
const FOSSIL = findId('陳舊的頭蓋化石', HIJ);   // 特性「頭蓋尖刺」只在戰鬥場受傷時觸發 ⇒ 放備戰不干擾
const FIREMEGA = (() => { for (const [id, c] of pool) if (/^超級/.test(c.name) && c.subtype === 'ex' && c.pokemonType === 'Fire' && HIJ(c)) return id; return null; })();
const DARKE = findId('基本【惡】能量'), FIREE = findId('基本【火】能量');
const ATTACKER = findId('尾立', (c) => c.attacks?.length === 1 && c.attacks[0].name === '掌擊' && !c.abilities?.length);   // 【無】×1、20、無效果
const GENGAR = findId('超級耿鬼ex', ab('影藏')), RELICANTH = findId('獵斑魚', ab('潛者捕捉')), ZEKROM_ICE = findId('闇黑酋雷姆ex');
const HOOD = findId('頭巾混混', (c) => c.attacks?.some((a) => a.name === '無賴攻擊'));
const SPIRIT = findId('花岩怪', ab('怨恨旋渦')), ZEBSTRIKA = findId('電擊魔獸', (c) => c.attacks?.some((a) => a.name === '漏電關節'));
const ELIXIR = findId('龍之秘藥'), WATERE = findId('基本【水】能量'), COLE = findId('基本【無】能量') ?? DARKE;

let _n = 0;
const I = (id, x = {}) => ({ iid: 'i' + (++_n), cardId: String(id), damage: 0, energyAttached: [], extraTools: [], ...x });
const ST = (p0, p1, x = {}) => ({ phase: 'playing', turnPhase: 'main', activePlayerIndex: 0, firstPlayerIdx: 0, turn: 5,
  isFirstTurn: false, log: [], pendingSelection: null, setupDone: [true, true],
  players: [{ name: 'A', active: null, bench: [], hand: [], deck: [], discard: [], prizes: [], ...p0 },
    { name: 'B', active: null, bench: [], hand: [], deck: [], discard: [], prizes: [], ...p1 }], ...x });
const deck = () => [I(PLAIN), I(PLAIN), I(PLAIN)];
const logs = (s) => s.log.map((l) => l.message ?? l.text ?? String(l)).join('\n');
const types = (s, idx, inst) => (EFF.getEffectivePokemonTypes(s, idx, inst, pool.get(inst.cardId), pool) ?? []).slice().sort();

console.log('① 前置：卡片與中央述詞');
T('A1 本檔依賴的卡全部找得到', () => {
  const NEED = { KEC, TOGE, TRACK, DARK, WATER, DRAGON, FIRE, PLAIN, SURF, RASCAL, MOMO, AKYO, BIRD, CITRON, SALT, SEAL, RUINS,
    BELL, METALLAB, BUFFALO, PIPPI, WATCH, FOSSIL, FIREMEGA, DARKE, FIREE, ATTACKER, GENGAR, RELICANTH, ZEKROM_ICE, HOOD, ELIXIR, WATERE, SPIRIT, ZEBSTRIKA };
  const bad = Object.entries(NEED).filter(([, v]) => !v).map(([k]) => k);
  assert.equal(bad.length, 0, '找不到：' + bad.join(','));
  assert.equal(pool.get(KEC).pokemonType, 'Colorless');
  assert.equal(pool.get(TOGE).pokemonType, 'Metal');
});
T('A2 中央述詞：變隱龍在戰鬥場＝【無】＋自己備戰的屬性；火箭隊的監視塔消除特性後只剩【無】', () => {
  const k = I(KEC);
  const s = ST({ active: k, bench: [I(DARK), I(WATER)] }, { active: I(PLAIN) });
  assert.deepEqual(types(s, 0, k), ['Colorless', 'Darkness', 'Water']);
  const s2 = { ...s, activeStadium: I(WATCH) };
  assert.deepEqual(types(s2, 0, k), ['Colorless']);
});

T('A3 同步之軀讀備戰的「有效」屬性：備戰的托戈德瑪爾ex（印刷【鋼】、雙重屬性【雷】【鋼】）⇒ 變隱龍也有【雷】', () => {
  // 卡面：「若有寶可夢擁有2種以上的屬性，則每個屬性皆會擁有」（審查突變 M22：改讀備戰印刷屬性時這條必紅）
  const k = I(KEC);
  const s = ST({ active: k, bench: [I(TOGE)] }, { active: I(PLAIN) });
  assert.deepEqual(types(s, 0, k), ['Colorless', 'Lightning', 'Metal']);
});
console.log('② 行為端（多重屬性＝正例；印刷屬性／特性消除＝正對照）');
T('B1 衝浪海灘：戰鬥場的變隱龍（備戰有【水】）可以使用', () => {
  const k = I(KEC), w = I(WATER);
  const r = ENG.applyAction(ST({ active: k, bench: [w], deck: deck() }, { active: I(PLAIN) }, { activeStadium: I(SURF) }), { type: 'USE_STADIUM' }, pool);
  assert.ok(!/戰鬥場不是【水】寶可夢/.test(logs(r)), '變隱龍沒被認成【水】：' + logs(r).slice(-120));
  // 正對照：戰鬥場是普通【無】寶可夢 ⇒ 擋下
  const r2 = ENG.applyAction(ST({ active: I(PLAIN), bench: [I(WATER)], deck: deck() }, { active: I(PLAIN) }, { activeStadium: I(SURF) }), { type: 'USE_STADIUM' }, pool);
  assert.match(logs(r2), /戰鬥場不是【水】寶可夢/);
});
T('B2 顫弦蠑螈｜惡棍衝天：備戰的變隱龍（另一隻備戰是【惡】）可以當附能目標', () => {
  const rs = I(RASCAL), k = I(KEC), d = I(DARK), p = I(PLAIN), e = I(DARKE);
  let s = ST({ active: rs, bench: [k, d, p], deck: [e, I(PLAIN)] }, { active: I(PLAIN) });
  s = ENG.applyAction(s, { type: 'USE_ABILITY', iid: rs.iid, abilityIndex: 0, actorIdx: 0 }, pool);
  assert.equal(s.pendingSelection?.effectKey, 'rascal-skyward-pick', '沒有開牌庫搜尋：' + logs(s).slice(-120));
  s = ENG.applyAction(s, { type: 'RESOLVE_SELECTION', selectedIids: [e.iid], actorIdx: 0 }, pool);
  const v = s.pendingSelection?.params?.validIids ?? [];
  assert.ok(v.includes(k.iid), '變隱龍不在可選目標：' + JSON.stringify(v));
  assert.ok(v.includes(d.iid) && !v.includes(p.iid), '正對照（印刷【惡】在、普通【無】不在）不成立');
  s = ENG.applyAction(s, { type: 'RESOLVE_SELECTION', selectedIids: [k.iid], actorIdx: 0 }, pool);
  const kk = s.players[0].bench.find((b) => b.iid === k.iid);
  assert.ok(kk.energyAttached.some((x) => x.iid === e.iid) && kk.damage === 20, '附能／放 2 傷沒落在變隱龍');
});
T('B3 桃歹郎ex｜支配鎖鏈：備戰的變隱龍（另一隻備戰是【惡】）可以被換上場', () => {
  const m = I(MOMO), k = I(KEC), d = I(DARK);
  const s = ENG.applyAction(ST({ active: m, bench: [k, d], deck: deck() }, { active: I(PLAIN) }), { type: 'USE_ABILITY', iid: m.iid, abilityIndex: 0, actorIdx: 0 }, pool);
  const v = s.pendingSelection?.params?.validIids ?? [];
  assert.ok(v.includes(k.iid) && v.includes(d.iid), '可選清單：' + JSON.stringify(v) + ' / ' + logs(s).slice(-100));
});
T('B4 阿杏的秘招：戰鬥場的變隱龍（備戰有【惡】）可以選', () => {
  const card = I(AKYO), k = I(KEC), d = I(DARK);
  const s = ENG.applyAction(ST({ active: k, bench: [d, I(PLAIN)], hand: [card], deck: [I(DARKE), I(DARKE), I(PLAIN)] }, { active: I(PLAIN) }), { type: 'PLAY_TRAINER', iid: card.iid }, pool);
  const v = s.pendingSelection?.params?.validIids ?? [];
  assert.ok(v.includes(k.iid) && v.includes(d.iid), '可選清單：' + JSON.stringify(v));
  assert.equal(v.length, 2, '普通【無】寶可夢不該在清單');
});
T('B5 花舞鳥ex｜激動渦輪：備戰的變隱龍（另一隻備戰是【火】）可以接受基本【火】能量（判例 §17.44.F 同型）', () => {
  const b = I(BIRD), mg = I(FIREMEGA), k = I(KEC), f = I(FIRE), e = I(FIREE);
  let s = ST({ active: mg, bench: [b, k, f], hand: [e], deck: deck() }, { active: I(PLAIN) });
  s = ENG.applyAction(s, { type: 'USE_ABILITY', iid: b.iid, abilityIndex: 0, actorIdx: 0 }, pool);
  assert.equal(s.pendingSelection?.effectKey, 'exciting-turbo-pick-target', logs(s).slice(-120));
  assert.ok((s.pendingSelection.params.validTargetIids ?? []).includes(k.iid), '變隱龍不在目標清單');
  s = ENG.applyAction(s, { type: 'RESOLVE_SELECTION', selectedIids: [e.iid], actorIdx: 0 }, pool);
  s = ENG.applyAction(s, { type: 'RESOLVE_SELECTION', selectedIids: [k.iid], actorIdx: 0 }, pool);
  assert.ok(s.players[0].bench.find((x) => x.iid === k.iid).energyAttached.some((x) => x.iid === e.iid), '能量沒附上變隱龍');
});
T('B6 希特隆的機智：托戈德瑪爾ex（在場上【雷】＋【鋼】）恢復 60；沒附驅勁能量的鐵轍跡（只有【鋼】）不恢復', () => {
  const card = I(CITRON), t = I(TOGE, { damage: 60 }), tr = I(TRACK, { damage: 60 });
  const s = ENG.applyAction(ST({ active: t, bench: [tr], hand: [card], deck: deck() }, { active: I(PLAIN) }), { type: 'PLAY_TRAINER', iid: card.iid }, pool);
  assert.equal(s.players[0].active.damage, 0, '托戈德瑪爾ex 沒被當成【雷】：' + logs(s).slice(-100));
  assert.equal(s.players[0].bench[0].damage, 60, '正對照：鐵轍跡不是【雷】');
});
T('B7 風速狗｜懲治獠牙：對手戰鬥場的變隱龍（對手備戰有【惡】）＝【惡】寶可夢 → 200', () => {
  const pre = EFF.ATTACK_PRE.get('風速狗|懲治獠牙');
  const r = pre(ST({ active: I(PLAIN) }, { active: I(KEC), bench: [I(DARK)] }), 0, pool, {});
  assert.equal(r.damage, 200);
  const r2 = pre(ST({ active: I(PLAIN) }, { active: I(KEC), bench: [I(WATER)] }), 0, pool, {});
  assert.equal(r2.damage, 100, '正對照：備戰沒有【惡】⇒ 不加傷');
});
T('B8 力之鹽：戰鬥場變隱龍（備戰有鹽石巨靈＝【鬥】）攻擊 +30；監視塔消除同步之軀後不加', () => {
  const k = I(KEC), salt = I(SALT);
  const s = ST({ active: k, bench: [salt] }, { active: I(PLAIN) });
  const got = (st) => EFF.collectPassiveAttackBonuses(st, st.players[0], 0, k, pool.get(KEC), pool.get(PLAIN), pool).filter((x) => x.name === '力之鹽');
  assert.deepEqual(got(s).map((x) => x.bonus), [30], '變隱龍沒被當成【鬥】');
  assert.deepEqual(got({ ...s, activeStadium: I(WATCH) }), [], '正對照：監視塔消除同步之軀 ⇒ 變隱龍只有【無】');
});
T('B9 厚脂肪：攻擊方變隱龍（備戰有【水】）打備戰的白海獅 −30；備戰沒有【水】/【火】時不減', () => {
  const run = (benchType) => {
    const seal = I(SEAL);
    const s = ST({ active: I(KEC), bench: [I(benchType)] }, { active: I(PLAIN), bench: [seal] });
    const r = EFF.dealAttackDamageToTarget(s, 0, seal.iid, 100, pool);
    return (r.state ?? r).players[1].bench.find((b) => b.iid === seal.iid).damage;
  };
  assert.equal(run(WATER), 70);
  assert.equal(run(DRAGON), 100, '正對照');
});
T('B10 全金屬實驗室：備戰的變隱龍（另一隻備戰是托戈德瑪爾ex）＝【鋼】→ 招式傷害 −30', () => {
  const run = (other) => {
    const k = I(KEC);
    const s = ST({ active: I(PLAIN) }, { active: I(PLAIN), bench: [k, I(other)] }, { activeStadium: I(METALLAB) });
    const r = EFF.dealAttackDamageToTarget(s, 0, k.iid, 60, pool);
    return (r.state ?? r).players[1].bench.find((b) => b.iid === k.iid)?.damage ?? 'KO';
  };
  assert.equal(run(TOGE), 30);
  assert.equal(run(WATER), 60, '正對照');
});
T('B11 爆炸頭水牛｜捲牆：備戰的化石（在場上是【無】【基礎】）也受惠 −60', () => {
  const fo = I(FOSSIL, { fossilOnField: true });
  const s = ST({ active: I(PLAIN) }, { active: I(BUFFALO), bench: [I(BUFFALO), fo] });
  const r = EFF.dealAttackDamageToTarget(s, 0, fo.iid, 50, pool);
  assert.equal((r.state ?? r).players[1].bench.find((b) => b.iid === fo.iid)?.damage ?? 'KO', 0);
  // 正對照：只有 1 隻爆炸頭水牛 ⇒ 不減
  const fo2 = I(FOSSIL, { fossilOnField: true });
  const r2 = EFF.dealAttackDamageToTarget(ST({ active: I(PLAIN) }, { active: I(BUFFALO), bench: [fo2] }), 0, fo2.iid, 50, pool);
  assert.equal((r2.state ?? r2).players[1].bench.find((b) => b.iid === fo2.iid)?.damage ?? 'KO', 50);
});
T('B12 險惡廢墟：放上備戰的變隱龍（備戰已有【惡】）不放指示物；普通【無】寶可夢照放', () => {
  const k = I(KEC), p = I(PLAIN);
  let s = ST({ active: I(PLAIN), bench: [I(DARK)], hand: [k, p], deck: deck() }, { active: I(PLAIN) }, { activeStadium: I(RUINS) });
  s = ENG.applyAction(s, { type: 'PLAY_BASIC', iid: k.iid }, pool);
  s = ENG.applyAction(s, { type: 'PLAY_BASIC', iid: p.iid }, pool);
  const dmg = (iid) => s.players[0].bench.find((b) => b.iid === iid)?.damage;
  assert.equal(dmg(k.iid), 0, '變隱龍被放指示物：' + logs(s).slice(-120));
  assert.equal(dmg(p.iid), 20, '正對照');
});
T('B13 暗黑鈴：自己戰鬥場的變隱龍（備戰有【惡】）不混亂，對手照常混亂', () => {
  const card = I(BELL), k = I(KEC);
  const s = ENG.applyAction(ST({ active: k, bench: [I(DARK)], hand: [card], deck: deck() }, { active: I(PLAIN) }), { type: 'PLAY_TRAINER', iid: card.iid }, pool);
  const conf = (a) => [a.status, a.secondaryStatus, a.tertiaryStatus].includes('confused');
  assert.ok(!conf(s.players[0].active), '變隱龍被混亂了');
  assert.ok(conf(s.players[1].active), '正對照：對手應混亂');
});
T('B14 妖精領域：對手戰鬥場的變隱龍（備戰有【龍】）弱點改【超】', () => {
  const k = I(KEC);
  const s = ST({ active: I(PIPPI) }, { active: k, bench: [I(DRAGON)] });
  assert.equal(EFF.getEffectiveWeaknessType(s, 0, k, pool.get(KEC), pool).type, 'Psychic');
  const k2 = I(KEC);
  const s2 = ST({ active: I(PIPPI) }, { active: k2, bench: [I(WATER)] });
  assert.equal(EFF.getEffectiveWeaknessType(s2, 0, k2, pool.get(KEC), pool).type, 'Fighting', '正對照');
});

// 審查 P3-2：側別（ownerIdx）與實體（inst）傳錯時，只有變隱龍會讀錯一側的備戰 ⇒ 以下每條都讓「攻擊方／防守方」
//   兩側的備戰屬性不同，傳錯側就一定翻紅。
const atk = (s) => ENG.applyAction(s, { type: 'ATTACK', attackIndex: 0, discardedEnergyIids: [] }, pool);
const withE = (id, n = 1) => I(id, { energyAttached: Array.from({ length: n }, () => I(COLE)) });
T('B15 冰河期：對手戰鬥場的變隱龍（對手備戰有【龍】）麻痺；【龍】只在自己備戰時不麻痺', () => {
  const post = EFF.ATTACK_POST.get('闇黑酋雷姆ex|冰河期');
  const para = (myBench, oppBench) => { const r = post(ST({ active: I(ZEKROM_ICE), bench: [I(myBench)] }, { active: I(KEC), bench: [I(oppBench)] }), 0, pool, {});
    const a = (r.state ?? r).players[1].active; return [a.status, a.secondaryStatus, a.tertiaryStatus].includes('paralyzed'); };
  assert.equal(para(WATER, DRAGON), true);
  assert.equal(para(DRAGON, WATER), false, '正對照：讀錯一側');
});
T('B16 頭巾混混｜無賴攻擊：戰鬥場變隱龍（備戰有【惡】）也算 1 隻【惡】寶可夢（共 2 隻）；【惡】在對手側時不算', () => {
  const pre = EFF.ATTACK_PRE.get('頭巾混混|無賴攻擊');
  const cnt = (myBench, oppBench) => { const r = pre(ST({ active: I(KEC), bench: [I(myBench)] }, { active: I(PLAIN), bench: [I(oppBench)] }), 0, pool, {});
    return Number((logs(r.state).match(/自方惡寶可夢 (\d+) 隻/) || [])[1]); };
  assert.equal(cnt(DARK, WATER), 2);
  assert.equal(cnt(WATER, DARK), 0, '正對照：讀錯一側');
});
T('B17 龍之秘藥：戰鬥場變隱龍（備戰有【龍】、受傷 30）可用並恢復；【龍】只在對手側時不能用', () => {
  const run = (myBench, oppBench) => { const card = I(ELIXIR), k = I(KEC, { damage: 30 });
    const r = ENG.applyAction(ST({ active: k, bench: [I(myBench)], hand: [card], deck: deck() }, { active: I(PLAIN), bench: [I(oppBench)] }), { type: 'PLAY_TRAINER', iid: card.iid }, pool);
    return r.players[0].active.damage; };
  assert.equal(run(DRAGON, WATER), 0);
  assert.equal(run(WATER, DRAGON), 30, '正對照');
});
T('B18 影藏：超級耿鬼ex 在場時，被 ex 擊昏的變隱龍（同步之軀取得【惡】）讓對手少拿 1 張；監視塔消除同步之軀時不算', () => {
  // ⚠ 超級耿鬼ex 本身是【惡】且必在防守方側 ⇒ 變隱龍一定拿得到【惡】，側別互換的突變在這裡是等價的；
  //   改用監視塔（消除【無】寶可夢的特性）當正對照，證明讀的是有效屬性、不是印刷屬性。
  const mods = (x) => { const k = I(KEC);
    const st = ST({ active: I(GENGAR) }, { active: k, bench: [I(WATER), I(GENGAR)] }, x);
    return EFF.koDefenderSidePrizeModifiers({ boardState: st, koInst: k, koCard: pool.get(KEC), defenderIdx: 1, atkCard: pool.get(GENGAR),
      takerName: 'A', toolsJammed: false, pool }).mods.filter((m) => /影藏/.test(m.label ?? m.log ?? '')).length; };
  assert.equal(mods({}), 1);
  assert.equal(mods({ activeStadium: I(WATCH) }), 0, '正對照：同步之軀被消除');
});
T('B19 engine 主管線：全金屬實驗室／鐵之防禦強化對戰鬥場的變隱龍（自己備戰有托戈德瑪爾ex）−30；攻擊方側有【鋼】時不減', () => {
  const run = (defBench, atkBench, x = {}) => { const s = ST({ active: withE(ATTACKER, 2), bench: [I(atkBench)] }, { active: I(KEC), bench: [I(defBench)], ...x.p1 }, x.st ?? {});
    return atk(s).players[1].active.damage; };
  const lab = { st: { activeStadium: I(METALLAB) } };
  assert.equal(run(WATER, WATER, lab), 20, '前置：沒有【鋼】時 20');
  assert.equal(run(TOGE, WATER, lab), 0, '全金屬實驗室沒減到');
  assert.equal(run(WATER, TOGE, lab), 20, '正對照：讀錯一側');
  // 鐵之防禦強化（metalShieldThisTurn）
  const shield = (defBench, atkBench) => { const s = ST({ active: withE(ATTACKER, 2), bench: [I(atkBench)] }, { active: I(KEC), bench: [I(defBench)], metalShieldThisTurn: true });
    return atk(s).players[1].active.damage; };
  assert.equal(shield(TOGE, WATER), 0, '鐵之防禦強化沒減到');
  assert.equal(shield(WATER, TOGE), 20, '正對照');
});
T('B20 engine 主管線：厚脂肪（攻擊方變隱龍、自己備戰有【水】）打戰鬥場白海獅 −30；【水】只在防守方側時不減', () => {
  const run = (atkBench, defBench) => { const s = ST({ active: withE(KEC, 3), bench: [I(atkBench)] }, { active: I(SEAL), bench: [I(defBench)] });
    const r = atk(s); return r.players[1].active.damage; };
  const base = run(DRAGON, DRAGON);
  assert.ok(base === 60 || base === 120, '前置：伏擊 60 或 120（擲幣）—— ' + base);
  // 擲幣會變 ⇒ 用差值：同一個亂數種子下比較，退而求其次：多跑幾次取「有減」與「沒減」的集合
  const seen = new Set(); for (let i = 0; i < 12; i++) seen.add(run(WATER, DRAGON));
  assert.ok([...seen].every((d) => d === 30 || d === 90), '厚脂肪沒減到：' + [...seen]);
  const seen2 = new Set(); for (let i = 0; i < 12; i++) seen2.add(run(DRAGON, WATER));
  assert.ok([...seen2].every((d) => d === 60 || d === 120), '正對照：讀錯一側也減了：' + [...seen2]);
});
T('B21 engine 主管線：捲牆對戰鬥場的化石（【無】【基礎】）−60', () => {
  const fo = I(FOSSIL, { fossilOnField: true });
  const s = ST({ active: withE(ATTACKER, 2) }, { active: fo, bench: [I(BUFFALO), I(BUFFALO)] });
  const r = atk(s);
  assert.equal(r.players[1].active?.damage ?? 'KO', 0);
});
T('B22 獵斑魚｜潛者捕捉：被招式擊昏的變隱龍（同步之軀取得【水】）＝【水】寶可夢 ⇒ 觸發；監視塔消除同步之軀時不觸發', () => {
  // ⚠ 獵斑魚本身是【水】且必在防守方側 ⇒ 側別互換等價；用監視塔當正對照（同 B18）。
  const run = (x) => { const k = I(KEC, { damage: 70, energyAttached: [I(WATERE)] });
    const s = ST({ active: withE(ATTACKER, 2), bench: [I(PLAIN)] }, { active: k, bench: [I(DRAGON), I(RELICANTH)] }, x);
    return logs(atk(s)); };
  assert.match(run({}), /潛者捕捉/);
  assert.doesNotMatch(run({ activeStadium: I(WATCH) }), /潛者捕捉/, '正對照');
});
T('B23 白海獅｜厚脂肪在戰鬥場也會減傷（v6.527 起漏掉：engine 主管線的 continue 沒列 BY_ATTACKER 表）', () => {
  const WA = (() => { for (const [id, c] of pool) if (c.supertype === 'Pokemon' && HIJ(c) && c.stage === 'Basic' && !c.abilities?.length && c.pokemonType === 'Water'
    && c.attacks?.length === 1 && !c.attacks[0].effect && c.attacks[0].damage === '20' && c.attacks[0].cost.length === 1) return id; return null; })();
  assert.ok(WA, '找不到 20 傷害的【水】攻擊者');
  const run = (def) => atk(ST({ active: I(WA, { energyAttached: [I(WATERE)] }) }, { active: I(def) })).players[1].active.damage;
  assert.equal(run(SEAL), 0, '印刷【水】攻擊戰鬥場白海獅沒有 −30');
  assert.equal(run(PLAIN), 20, '正對照');
});

T('B24 鍬農炮蟲｜伏特替換：只能換上【雷】寶可夢（審查 P2-1，原本可換任何備戰）；備戰的變隱龍（另一隻是托戈德瑪爾ex）可選', () => {
  const post = EFF.ATTACK_POST.get('鍬農炮蟲|伏特替換');
  const k = I(KEC), t = I(TOGE), p = I(PLAIN);
  const r = post(ST({ active: I(PLAIN), bench: [k, t, p] }, { active: I(PLAIN) }), 0, pool, {});
  const pend = (r.state ?? r).pendingSelection;
  assert.equal(pend?.effectKey, 'do-switch');
  assert.deepEqual([...(pend.params?.validIids ?? [])].sort(), [k.iid, t.iid].sort(), '候選：' + JSON.stringify(pend.params));
  // 引擎中央消毒閘：送不在清單內的 iid 會被濾掉
  const st2 = ENG.applyAction({ ...(r.state ?? r), turnPhase: 'main' }, { type: 'RESOLVE_SELECTION', selectedIids: [p.iid], actorIdx: 0 }, pool);
  assert.notEqual(st2.players[0].active?.iid, p.iid, '普通【無】寶可夢被換上場');
  // 備戰沒有【雷】⇒ 不開選擇
  const r3 = post(ST({ active: I(PLAIN), bench: [I(PLAIN)] }, { active: I(PLAIN) }), 0, pool, {});
  assert.equal((r3.state ?? r3).pendingSelection, null);
});

T('B25 危險密林：中毒的變隱龍（自己備戰有【惡】）是【惡】寶可夢 ⇒ 不多放 2 個；【惡】在對手側時照放', () => {
  const JUNGLE = findId('危險密林');
  assert.ok(JUNGLE, '找不到危險密林');
  const run = (ownBench, oppBench) => {
    const k = I(KEC, { status: 'poisoned' });
    const s = ST({ active: I(PLAIN), bench: [I(oppBench)], deck: deck() }, { active: k, bench: [I(ownBench)], deck: deck() }, { activeStadium: I(JUNGLE) });
    const r = ENG.applyAction(s, { type: 'END_TURN' }, pool);
    return r.players[1].active?.damage;
  };
  assert.equal(run(DARK, WATER), 10);
  assert.equal(run(WATER, DARK), 30, '正對照：讀錯一側');
});

// ── 複審 P3-B 補測 ──
T('B26 花岩怪｜怨恨旋渦：戰鬥場的變隱龍（自己備戰有花岩怪＝【惡】）受招式傷害 ⇒ 攻擊方放 1 個；監視塔消除同步之軀時不放', () => {
  const run = (x) => { const a = withE(ATTACKER, 2);
    const s = ST({ active: a, bench: [I(WATER)] }, { active: I(KEC), bench: [I(SPIRIT)] }, x);
    return atk(s).players[0].active?.damage; };
  assert.equal(run({}), 10);
  assert.equal(run({ activeStadium: I(WATCH) }), 0, '正對照');
});
T('B26b 怨恨旋渦（化隱攻擊方擋下時的 log 判定 blockedRetaliationNames）：只列「本來會觸發」的反擊', () => {
  // 攻擊方怨影娃娃｜化隱不受對手特性影響 ⇒ 怨恨旋渦被擋下，log 寫出它的名字；前提是變隱龍此刻是【惡】。
  const SHUPPET = findId('怨影娃娃', ab('化隱')), PSYE = findId('基本【超】能量');
  assert.ok(SHUPPET && PSYE, '找不到怨影娃娃｜化隱');
  const run = (x) => { const a = I(SHUPPET, { energyAttached: [I(PSYE)] });
    const s = ST({ active: a, bench: [I(WATER)] }, { active: I(KEC), bench: [I(SPIRIT)] }, x);
    return /怨恨旋渦/.test(logs(atk(s))); };
  assert.equal(run({}), true, '變隱龍（【惡】）被打時沒有列出被擋下的怨恨旋渦');
  assert.equal(run({ activeStadium: I(WATCH) }), false, '正對照：同步之軀被消除 ⇒ 本來就不會觸發，不該列');
  // ⚠ 持有者花岩怪自己在戰鬥場的那一份（makeFieldWideRetaliationFn）問的是花岩怪本身（印刷【惡】），側別互換是等價突變。
});
T('B27 電擊魔獸｜漏電關節：看的是對手場上（對手有【水】→ 160；只有自己有【水】→ 40）', () => {
  // ⚠ 場上有【水】一定有印刷【水】的寶可夢（同步之軀只能複製備戰已有的屬性）⇒ 這一條只能守「看哪一側」。
  const pre = EFF.ATTACK_PRE.get('電擊魔獸|漏電關節');
  assert.equal(pre(ST({ active: I(ZEBSTRIKA), bench: [I(DRAGON)] }, { active: I(KEC), bench: [I(WATER)] }), 0, pool, {}).damage, 160);
  assert.equal(pre(ST({ active: I(ZEBSTRIKA), bench: [I(WATER)] }, { active: I(KEC), bench: [I(DRAGON)] }), 0, pool, {}).damage, 40, '正對照');
});
T('B28 鐵之防禦強化（備戰）：備戰的變隱龍（另一隻備戰是托戈德瑪爾ex）−30；【鋼】只在攻擊方側時不減', () => {
  const run = (defOther, atkBench) => { const k = I(KEC);
    const s = ST({ active: I(PLAIN), bench: [I(atkBench)] }, { active: I(PLAIN), bench: [k, I(defOther)], metalShieldThisTurn: 1 });
    const r = EFF.dealAttackDamageToTarget(s, 0, k.iid, 60, pool);
    return (r.state ?? r).players[1].bench.find((b) => b.iid === k.iid)?.damage ?? 'KO'; };
  assert.equal(run(TOGE, WATER), 30);
  assert.equal(run(WATER, TOGE), 60, '正對照');
});
T('B29 獵斑魚｜潛者捕捉（備戰被招式擊昏，effects 路徑）：備戰的變隱龍（另一隻備戰是獵斑魚＝【水】）觸發；監視塔時不觸發', () => {
  const run = (x) => { const k = I(KEC, { damage: 60, energyAttached: [I(WATERE)] });
    const s = ST({ active: I(PLAIN) }, { active: I(PLAIN), bench: [k, I(RELICANTH)] }, x);
    const r = EFF.dealAttackDamageToTarget(s, 0, k.iid, 60, pool);
    return ((r.state ?? r)._diverCatchQueue ?? []).length; };   // 排進佇列，由出口統一詢問
  assert.equal(run({}), 1);
  assert.equal(run({ activeStadium: I(WATCH) }), 0, '正對照');
});
T('B30 獵斑魚｜潛者捕捉（engine 收尾掃描 sanityKOSweep 的備戰昏厥）：變隱龍觸發；監視塔時不觸發', () => {
  const run = (x) => { const k = I(KEC, { damage: 200, energyAttached: [I(WATERE)] });
    const s = ST({ active: I(PLAIN), deck: deck() }, { active: I(PLAIN), bench: [k, I(RELICANTH)], deck: deck() }, x);
    return ENG.applyAction(s, { type: 'END_TURN' }, pool).pendingSelection?.effectKey ?? null; };
  assert.equal(run({}), 'diver-catch-confirm');
  assert.equal(run({ activeStadium: I(WATCH) }), null, '正對照');
});

// ───────── S 組：靜態分類 ─────────
console.log('③ 靜態分類：每一處 `.pokemonType` 讀取都要登記用途');
// 用途：
//   energy   — 讀的是能量卡（基本能量欄位常為空 ⇒ 都帶【X】卡名 fallback）
//   printed  — 主詞是牌庫／手牌／棄牌區／翻開的卡，或組牌／卡表／卡片頁（判例 §17.41.C：不在場上＝印刷屬性）
//   central  — 中央有效屬性述詞本身的「印刷屬性」那一格，或沒有傳入有效屬性時的退路
//   watchtower — 火箭隊的監視塔「消除【無】寶可夢特性」的閘：屬於「特性消除」維度，必須讀印刷屬性
//               （有效屬性本身要先問特性有沒有被消除 ⇒ 改讀有效屬性會無限遞迴；化石由中央
//                isAbilityHolderEffective 的 fossilOnField 處理）
//   proxy    — 銅鏡怪：讀「卡面寫的那個屬性」（自己沒有屬性變更特性）
//   ai       — 本機 AI 的能量偏好啟發式（不是規則判定）
//   cosmetic — 音效顏色／放大圖標籤
//   dead     — 零呼叫端的死碼
//   type     — 型別宣告
const CLASSIFIED = [
  // [檔案（相對 src/）, 該行去頭尾空白後必須包含的片段, 用途, 次數]
  ['lib/cards/types.ts', 'pokemonType?: EnergyType;', 'type', 1],
  ['lib/game/effects/_shared.ts', "return card?.pokemonType ? [card.pokemonType] : [];", 'central', 1],
  ['lib/game/effects.ts', "const _printed = attackerCard?.pokemonType ? [attackerCard.pokemonType] : [];", 'central', 1],
  ['lib/game/effects.ts', "(atkTypes ?? (att.pokemonType ? [att.pokemonType] : []))", 'central', 2],
  ['lib/game/effects/cards/v2999_g3_wave1.ts', "const t = atkTypes ?? (att.pokemonType ? [att.pokemonType] : []);", 'central', 1],
  ['lib/game/effects/cards/v2590_i_wave9_misc3.ts', "predicate: (defCard: { name: string; subtype?: string; stage?: string; pokemonType?: string } | undefined,", 'type', 1],
  // 監視塔（特性消除維度）
  ['lib/game/effects/_shared.ts', "if (rocketWatchtower && card.pokemonType === 'Colorless') continue;", 'watchtower', 1],
  ['lib/game/effects.ts', "if (victimCard.pokemonType === 'Colorless' && state.activeStadium) {", 'watchtower', 1],
  ['lib/game/effects.ts', "if (!card || card.pokemonType !== 'Colorless') return false;", 'watchtower', 2],
  ['lib/game/effects.ts', "if (watchtowerBlocks && c.pokemonType === 'Colorless') continue;", 'watchtower', 1],
  ['lib/game/effects.ts', "if (card.pokemonType === 'Colorless' && state.activeStadium) {", 'watchtower', 1],
  ['lib/game/engine.ts', "if (!pokeCard || pokeCard.pokemonType !== 'Colorless') return false;", 'watchtower', 1],
  ['lib/game/effects/cards/v3001_g3_wave3.ts', "const isColorlessOnField = holderCard.pokemonType === 'Colorless' || !!holderInst?.fossilOnField;", 'watchtower', 1],
  // Rule 40（v6.703）：鏡面攻擊改讀選中招式的卡面，場上屬性仍走中央判準。
  ['lib/game/effects.ts', "return card.pokemonType === 'Fighting';", 'dead', 1],
  // 不在場上的卡（印刷屬性）
  ['lib/game/engine.ts', "hasEffectivePokemonType(state, aIdx, basePoke, baseCard, pool, 'Grass') && evoCard.pokemonType === 'Grass' &&", 'printed', 1],
  ['lib/game/engine.ts', "!(forestBypassBase && ec.pokemonType === 'Grass')) return false;", 'printed', 1],
  ['lib/game/effects.ts', "regPost('刺龍王ex|王之號召', discardPokemonToBenchPost(3, '王之號召', c => c.pokemonType === 'Water', '【水】寶可夢'));", 'printed', 1],
  ['lib/game/effects/cards/m6a_wave5.ts', "3, '轟鳴呼聲', (c: Card) => c.pokemonType === 'Dragon', '【龍】寶可夢',", 'printed', 1],
  ['lib/game/effects/cards/v172_hij_batch.ts', "return card?.supertype === 'Pokemon' && card.pokemonType === 'Lightning';", 'printed', 1],
  ['lib/game/effects/cards/energy_cards.ts', "return cc?.supertype === 'Pokemon' && !cc.evolvesFrom && cc.pokemonType === 'Psychic';", 'printed', 1],
  ['lib/game/effects/cards/v169_supporters.ts', "if (card?.pokemonType !== 'Darkness') {", 'printed', 1],
  ['lib/game/effects/cards/m6_wave12.ts', "revealed.map(c => c.pokemonType)", 'printed', 2],
  ['lib/game/effects/cards/six_decks.ts', "if (card.supertype === 'Pokemon' && card.pokemonType === 'Fighting') return true;", 'printed', 2],
  ['lib/game/effects/cards/v2355_j_mark_batch.ts', "card.pokemonType === 'Psychic'", 'printed', 1],
  ['lib/game/effects/cards/m7_wave2.ts', "return card?.supertype === 'Pokemon' && card.pokemonType === 'Dragon';", 'printed', 1],
  ['lib/game/effects/cards/items_misc.ts', "card.pokemonType === 'Water'", 'printed', 3],
  // selection-filter／對戰頁的篩選器只服務 deck-search／hand-discard／discard-search（不含場上）
  ['lib/game/selection-filter.ts', "c.supertype === 'Pokemon'", 'printed', 11],
  ['lib/game/selection-filter.ts', "card.pokemonType", 'printed', 4],
  ['lib/game/ai.ts', "card.supertype === 'Pokemon'", 'printed', 4],
  ['routes/game/+page.svelte', "card.supertype === 'Pokemon'", 'printed', 13],
  ['routes/game/+page.svelte', "if (card.pokemonType !== t) return false;", 'printed', 1],
  ['routes/decks/+page.svelte', 'pokemonType', 'printed', -1],
  ['routes/cards/+page.svelte', 'pokemonType', 'printed', -1],
  ['routes/card/[id]/+page.svelte', 'pokemonType', 'printed', -1],
  // AI／外觀
  ['lib/game/ai.ts', "const targetType = targetCard?.pokemonType;", 'ai', 1],
  // 能量卡（變數名不在 ENERGY_VAR、上下文也沒有能量字樣的幾處）
  ['lib/game/effects/cards/v158_energy_chain.ts', "const enType = (card.pokemonType as SingleType | undefined);", 'energy', 1],
  ['lib/game/effects/cards/v2353_j_mark_batch.ts', "if (card.pokemonType === typeFilter) return true;", 'energy', 1],
  ['lib/game/effects/cards/white_lily_akamatsu.ts', "if (card.pokemonType) return card.pokemonType;", 'energy', 1],
  ['lib/game/effects.ts', "if (card.pokemonType === filter) return true;", 'energy', 1],   // energyMatchesType
  ['routes/game/+page.svelte', "return c.pokemonType ?? basicEnergyTypeFromName(c.name) ?? `?${iid}`;", 'energy', 1],   // 稜鏡充能：各不同屬性基本能量
  ['lib/game/damage-estimate.ts', "const ownType = String(pool.get(act.cardId)?.pokemonType ?? '');", 'ai', 1],
  ['lib/game/ai-energy.ts', "const type = pool.get(t.cardId)?.pokemonType;", 'ai', 1],
  ['lib/audio/sfx-events.ts', "const etype: EnergyType = (atkCard?.pokemonType as EnergyType) ?? 'Colorless';", 'cosmetic', 1],
  ['routes/game/+page.svelte', '{#if zoomCard.pokemonType}', 'cosmetic', 1],
  // Rule 40（v6.703）：逐條登記既有能量讀取。變數名稱或卡名比對不能證明目前讀的是能量卡。
  ["lib/game/ai.ts","const isDark = eCard.pokemonType === 'Darkness' || eCard.name.includes('【惡】');", "energy-exact", 1],
  ["lib/game/ai.ts","const isFire = eCard.pokemonType === 'Fire' || eCard.name.includes('【火】');", "energy-exact", 1],
  ["lib/game/ai.ts","const isPsy  = eCard.pokemonType === 'Psychic' || eCard.name.includes('【超】');", "energy-exact", 1],
  ["lib/game/ai.ts","else if (kind === 'Darkness' && (ec.pokemonType === 'Darkness' || ec.name.includes('【惡】'))) n++;", "energy-exact", 1],
  ["lib/game/ai.ts","else if (kind === 'Psychic' && (ec.pokemonType === 'Psychic' || ec.name.includes('【超】'))) n++;", "energy-exact", 1],
  ["lib/game/ai.ts","if (ec.pokemonType === 'Fire' || ec.name.includes('【火】')) fire++;", "energy-exact", 1],
  ["lib/game/ai.ts","if (ec.pokemonType === 'Psychic' || ec.name.includes('【超】')) psy++;", "energy-exact", 1],
  ["lib/game/ai.ts","if (kind === 'Fire' && (ec.pokemonType === 'Fire' || ec.name.includes('【火】'))) n++;", "energy-exact", 1],
  ["lib/game/ai.ts","return ec.pokemonType === 'Fighting' || /【鬥】/.test(ec.name ?? '');", "energy-exact", 1],
  ["lib/game/ai.ts","return ec.pokemonType === 'Grass' || /【草】/.test(ec.name);", "energy-exact", 2],
  ["lib/game/ai.ts","return ec.pokemonType === targetType ||", "energy-exact", 1],
  ["lib/game/effects.ts","&& (card.pokemonType === 'Fighting' || /【鬥】/.test(card.name));", "energy-exact", 1],
  ["lib/game/effects.ts","&& (cc.pokemonType === 'Fighting' || /【鬥】/.test(cc.name));", "energy-exact", 1],
  ["lib/game/effects.ts","&& (cc.pokemonType === 'Fire' || /【火】/.test(cc.name));", "energy-exact", 1],
  ["lib/game/effects.ts","&& (cc.pokemonType === 'Metal' || /【鋼】/.test(cc.name));", "energy-exact", 1],
  ["lib/game/effects.ts","&& (ec.pokemonType === 'Lightning' || /【雷】/.test(ec.name ?? ''));", "energy-exact", 1],
  ["lib/game/effects.ts","if (card?.supertype === 'Energy' && card.subtype === 'Basic' && (card.name.includes('鬥') || card.pokemonType === 'Fighting')) {", "energy-exact", 1],
  ["lib/game/effects.ts","if (card.pokemonType === t) return true;", "energy-exact", 1],
  ["lib/game/effects.ts","if (ec.pokemonType === type) return true;", "energy-exact", 1],
  ["lib/game/effects.ts","return card.pokemonType === 'Fighting' || /【鬥】/.test(card.name);", "energy-exact", 1],
  ["lib/game/effects.ts","return card.pokemonType === 'Grass' || /【草】/.test(card.name);", "energy-exact", 1],
  ["lib/game/effects/_shared.ts","if (ec.pokemonType === type) return true;", "energy-exact", 1],
  ["lib/game/effects/cards/m2_dragon_charizard_batch.ts","&& (card.pokemonType === type || card.name.includes(label));", "energy-exact", 1],
  ["lib/game/effects/cards/six_decks.ts","(card.pokemonType === 'Water' || /【水】/.test(card.name));", "energy-exact", 1],
  ["lib/game/effects/cards/v155_attacks.ts","&& (ec.pokemonType === 'Grass' || /【草】/.test(ec.name ?? ''));", "energy-exact", 1],
  ["lib/game/effects/cards/v158_energy_chain.ts","const t = (c.pokemonType as SingleType | undefined) ?? nameToType(c.name);", "energy-exact", 1],
  ["lib/game/effects/cards/v2353_j_mark_batch.ts","(card.pokemonType === typeFilter || (typeText ? card.name.includes(typeText) : false))", "energy-exact", 1],
  ["lib/game/effects/cards/v2354_j_mark_batch.ts","if (card.pokemonType === 'Lightning') return true;", "energy-exact", 1],
  ["lib/game/effects/cards/v2380_j_abilities_batch.ts","if (ec.pokemonType === type) return true;", "energy-exact", 1],
  ["lib/game/effects/cards/v2402_mega_gardevoir.ts","return c.pokemonType === 'Psychic' || /【超】/.test(c.name);", "energy-exact", 1],
  ["lib/game/effects/cards/v2500_i_wave3b_discard.ts","&& (card.pokemonType === 'Grass' || /【草】/.test(card.name));", "energy-exact", 1],
  ["lib/game/effects/cards/v2550_i_wave5_meta.ts","&& (card.pokemonType === 'Fire' || /【火】/.test(card.name));", "energy-exact", 1],
  ["lib/game/effects/cards/v2560_i_wave6_complex.ts","&& (card.pokemonType === 'Water' || /【水】/.test(card.name))) {", "energy-exact", 1],
  ["lib/game/effects/cards/v2580_i_wave8_misc2.ts","if (ec.pokemonType === type) return true;", "energy-exact", 1],
  ["lib/game/effects/cards/v2600_i_wave10_conditional.ts","&& (card.pokemonType === 'Fire' || /【火】/.test(card.name))) {", "energy-exact", 1],
  ["lib/game/effects/cards/v2610_i_wave11_misc4.ts","&& (card.pokemonType === 'Fighting' || /【鬥】/.test(card.name));", "energy-exact", 3],
  ["lib/game/effects/cards/v2650_i_wave15_misc8.ts","if (ec.pokemonType === type) return true;", "energy-exact", 1],
  ["lib/game/effects/cards/v2660_i_wave16_misc9.ts","if (ec.pokemonType === type) return true;", "energy-exact", 1],
  ["lib/game/effects/cards/v2750_h_wave2_full.ts","if (ec.pokemonType === type) return true;", "energy-exact", 1],
  ["lib/game/effects/cards/v2750_h_wave2_full.ts","let t = ec.pokemonType as string | undefined;", "energy-exact", 1],
  ["lib/game/effects/cards/v2770_cross_mark_cleanup.ts","if (ec.pokemonType === type) return true;", "energy-exact", 1],
  ["lib/game/effects/cards/v2996_g4_wave2.ts","if (c.pokemonType === type) return true;", "energy-exact", 1],
  ["lib/game/engine.ts","(cc.pokemonType === 'Water' || /【水】/.test(cc.name));", "energy-exact", 1],
  ["lib/game/engine.ts","&& (cc.pokemonType === 'Fire' || /【火】/.test(cc.name));", "energy-exact", 1],
  ["lib/game/engine.ts","&& (cc.pokemonType === 'Grass' || /【草】/.test(cc.name));", "energy-exact", 2],
  ["lib/game/engine.ts","&& (cc.pokemonType === 'Lightning' || /【雷】/.test(cc.name));", "energy-exact", 1],
  ["lib/game/engine.ts","&& (cc.pokemonType === 'Metal' || /【鋼】/.test(cc.name));", "energy-exact", 1],
  ["lib/game/engine.ts","if (c.pokemonType) return [c.pokemonType];", "energy-exact", 1],
  ["lib/game/engine.ts","if (cc.pokemonType === 'Fighting' || /【鬥】/.test(cc.name)) return true;", "energy-exact", 1],
  ["lib/game/engine.ts","if (cc.pokemonType === 'Fire' || /【火】/.test(cc.name)) return true;", "energy-exact", 1],
  ["lib/game/engine.ts","if (ec.pokemonType === type) return true;", "energy-exact", 1],
  ["lib/game/selection-filter.ts","if (ec.pokemonType === type) return true;", "energy-exact", 1],
  ["lib/game/selection-filter.ts","if (ec.pokemonType) return ec.pokemonType as EnergyType;", "energy-exact", 1],
  ["routes/game/+page.svelte","const t: string = ec.pokemonType || (m && BLUE_ZH_TYPE[m[1]]) || 'Colorless';", "energy-exact", 1],
  ["routes/game/+page.svelte","if (ec.pokemonType) t = ec.pokemonType;", "energy-exact", 1],
  ["routes/game/MobilePortraitBattle.svelte","if (ec.pokemonType) t = ec.pokemonType;", "energy-exact", 1],
];

function srcFiles(root) {
  const out = [];
  const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); const st = statSync(p);
    if (st.isDirectory()) walk(p); else if (/\.(ts|svelte)$/.test(f)) out.push(p); } };
  walk(join(root, 'src'));
  return out;
}
const scan = (root, mutate) => {
  const hits = [];
  for (const p of srcFiles(root)) {
    // Rule 40（v6.703）：分類表使用統一的路徑分隔符號，Windows 和 CI 觀察同一批位置。
    const file = relative(join(root, 'src'), p).replace(/\\/g, '/');
    const original = readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
    const raw = mutate ? mutate(file, original) : original;
    if (!raw.includes('pokemonType')) continue;
    let body;
    try { body = stripCommentsBlankChecked(raw, { label: p }); } catch { body = raw; }
    const lines = body.split('\n');
    lines.forEach((ln0, i) => {
      // 行尾 `//` 註解不算（粗略：`//` 前面是空白才當註解，避免切到網址字串）
      const ln = ln0.replace(/\s\/\/(?!\/).*$/, '');
      // 審查 P3-1：解構、括號存取也要掃到 ⇒ 認任何 pokemonType 識別字（字串常值裡的除外不另處理：出現就登記）
      if (!/\bpokemonType\b/.test(ln)) return;
      hits.push({ file, line: i + 1, text: ln.trim() });
    });
  }
  return hits;
};
const classify = (hits) => {
  const used = new Map(CLASSIFIED.map((e, i) => [i, 0]));
  const unclassified = [];
  for (const h of hits) {
    const idx = CLASSIFIED.findIndex(([f, frag, kind]) => f === h.file && frag != null
      && (kind === 'energy-exact' ? h.text === frag : h.text.includes(frag)));
    if (idx >= 0) { used.set(idx, used.get(idx) + 1); continue; }
    unclassified.push(h);
  }
  return { used, unclassified };
};
const HITS = scan(SRCROOT);
T('S1 掃描器下限（至少 120 處讀取，避免空真）', () => assert.ok(HITS.length >= 120, '只掃到 ' + HITS.length));
const { used, unclassified } = classify(HITS);
T('S2 沒有未分類的 `.pokemonType` 讀取（場上寶可夢一律走 fieldPokemonHasType／getEffectivePokemonTypes）', () => {
  assert.equal(unclassified.length, 0, '未分類：\n' + unclassified.map((h) => `  ${h.file}:${h.line}  ${h.text.slice(0, 140)}`).join('\n'));
});
T('S3 分類表的每一條都還有命中（次數與登記一致；-1＝不限次數；0＝保留位置不檢查）', () => {
  const bad = [];
  CLASSIFIED.forEach(([f, frag, , n], i) => { if (frag == null || n === 0) return; const u = used.get(i);
    if (n === -1 ? u < 1 : u !== n) bad.push(`${f} 「${frag.slice(0, 60)}」 登記 ${n} 次、實際 ${u} 次`); });
  assert.equal(bad.length, 0, bad.join('\n'));
});
T('S4 正對照：把一處場上讀取改回直讀印刷屬性 ⇒ 分類器必須抓到', () => {
  const fake = [
    { file: 'lib/game/effects/cards/six_decks.ts', line: 1, text: "return allMy.some(pk => pool.get(pk.cardId)?.pokemonType === 'Darkness');", ctx: '' },
    { file: 'lib/game/engine.ts', line: 1, text: "if (!player.active || activeCard?.pokemonType !== 'Water') {", ctx: "const activeCard = player.active ? pool.get(player.active.cardId) : null;" },
    { file: 'lib/game/effects.ts', line: 1, text: "['力之鹽', (att) => att.pokemonType === 'Fighting' ? 30 : 0],", ctx: '' },
  ];
  assert.equal(classify(fake).unclassified.length, 3);
  // 反向：能量卡讀取不可被誤抓
  // Rule 40（v6.703）：反向對照使用實際登記的能量讀取，並核對分類器認得它們。
  const energy = [{ file: 'lib/game/ai.ts', line: 1, text: "return ec.pokemonType === 'Grass' || /【草】/.test(ec.name);" },
    { file: 'lib/game/effects.ts', line: 1, text: 'if (card.pokemonType === t) return true;' }];
  assert.equal(classify(energy).unclassified.length, 0);
  // 同一行有能量判斷、但屬性讀的是寶可夢 ⇒ 仍要抓到
  const mixed = [{ file: 'lib/game/x.ts', line: 1, text: "if (!isBasicEnergyOf(eCard, 'Fire', '【火】') || tCard?.pokemonType !== 'Fire') return st;", ctx: '' },
    // 審查突變 M18b／M29：`cc` 是寶可夢卡
    { file: 'lib/game/x.ts', line: 1, text: "return cc?.pokemonType === 'Darkness' && cc?.name !== '桃歹郎ex';", ctx: 'const cc = pool.get(c.cardId);' },
    // 審查突變 M30：寶可夢的【基礎】判斷不是能量
    { file: 'lib/game/x.ts', line: 1, text: "return c.pokemonType === 'Fire';", ctx: "if (c.subtype === 'Basic') {" },
    // 審查 P3-1(c)：解構與括號存取
    { file: 'lib/game/x.ts', line: 1, text: "const { pokemonType } = pool.get(a.cardId)!;", ctx: '' },
    { file: 'lib/game/x.ts', line: 1, text: "return card['pokemonType'] === 'Dragon';", ctx: "if (card?.supertype === 'Energy') return false;" },
    // 複審突變 N5：`!== 'Energy'` 恰好證明是寶可夢
    { file: 'lib/game/x.ts', line: 1, text: "const k = pool.get(c.cardId); return !!k && k.supertype !== 'Energy' && k.pokemonType === 'Lightning';", ctx: '' },
    // 複審突變 N6：卡名 fallback 沒寫具體屬性
    { file: 'lib/game/x.ts', line: 1, text: "return bc.pokemonType === ptype || bc.name.includes('【');", ctx: '' },
  ];
  { const caught = new Set(classify(mixed).unclassified.map((h) => h.text));
    const leaked = mixed.filter((m) => !caught.has(m.text)).map((m) => m.text);
    assert.deepEqual(leaked, [], '寶可夢屬性讀取被誤放行：' + JSON.stringify(leaked)); }
});

// 歷史版的同一行早已直接讀屬性，由 S2 實測。
if (!argBase) T('S5 真程式突變：場上的備戰寶可夢命名為 ec 也不能通過能量欄位分類', () => {
  const anchor = 'const has = state.players[aIdx].bench.some(b => fieldPokemonHasType(state, aIdx, b, pool, ptype));';
  const changed = 'const has = state.players[aIdx].bench.some(b => { const ec = pool.get(b.cardId); return ec?.pokemonType === ptype; });';
  const hits = scan(ROOT, (file, source) => {
    if (file !== 'lib/game/effects.ts') return source;
    assert.equal(source.split(anchor).length, 2, '必須只突變實際的備戰屬性判準');
    return source.replace(anchor, () => changed);
  });
  const rejected = classify(hits).unclassified;
  assert.equal(rejected.length, 1, JSON.stringify(rejected));
  assert.ok(rejected[0].text.includes(changed), '必須抓到突變的場上讀取');
});

console.log('\n' + (argBase ? `［HEAD-FAIL 對 ${argBase}］` : '') + `${pass} PASS / ${fail} FAIL`);
if (argBase) {
  console.log('紅：' + results.filter((r) => !r[1]).map((r) => r[0].split(' ')[0]).join('、'));
  console.log('綠：' + results.filter((r) => r[1]).map((r) => r[0].split(' ')[0]).join('、'));
  process.exit(0);
}
process.exit(fail ? 1 : 0);
