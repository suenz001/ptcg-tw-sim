#!/usr/bin/env node
/**
 * v6.771 守衛（A 組：昏厥、獎賞、受傷時效果）——站長 2026-12-27 逐題判定。全部用真的 applyAction 跑。
 *   T1  第 1 題 進階手冊 I-E 勝負表 11 格 × 5 種同時昏厥的路徑（反擊／死亡宣告／同命戰鬥／希望護身符視窗／正面朝上的獎賞）
 *   T2  第 2 題 九尾｜障眼法：受傷時／昏厥時的抽牌處理完才數手牌；拿獎賞之前的張數
 *   T3  第 4 題 使用招式的寶可夢離場 ⇒ 奢華炸彈不放、也不丟（依卡面掃出整批招式）
 *   T4  第 15 題「受到傷害時」先後會影響結果 ⇒ 持有者選；不影響 ⇒ 不問；沒有能量可選 ⇒ 不開視窗
 *   T5  第 8／⑪ 題 白蕾雅／巴貝娜與荷蓮娜／貪婪食客照宣告當下的攻擊方；狙擊路徑同一套
 *   T6  第 16 題 沉重接力棒＋潛者捕捉 ⇒ 持有者先選順序，剩下的能量才給後面的
 *   T7  第 20 題 希望護身符至少選 1 張；H・I・J「從牌庫任意選擇」整批掃描
 *   T8  第 ⑦ 題 脆弱蛻殼／障眼法讓獎賞變 0 張時古舊能量算用掉
 *   S*  掃描型守衛：新卡用同句型的卡面時一定會被檢查到
 *   H   HEAD-FAIL（v6.769）＋正對照；M 突變
 * Run: node scripts/test-v6771-a-ko-prize-damaged.mjs
 */
import { build } from 'esbuild';
import { readFileSync, readdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';
import { extractBaseArchive } from './lib/base-archive.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE_SHA = '912cc945416e63a6c72eaca97dd2f4fb6b356a52';   // v6.769
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' — ' + x : '')); } };
const tmps = [];
process.on('exit', () => { for (const p of tmps) { try { rmSync(p, { recursive: true, force: true }); } catch {} } });

/** 打包引擎；mut＝[檔名結尾, 原文, 換成]：在記憶體裡改一處（突變測試），原文必須恰好出現一次。 */
async function load(srcRoot, mut) {
  const d = mkdtempSync(join(tmpdir(), 'v6771a-')); tmps.push(d);
  const S = join(d, 's.js'), O = join(d, 'o.mjs');
  writeFileSync(S, 'export const base="";export const assets="";');
  const G = join(srcRoot, 'src/lib/game').replace(/\\/g, '/');
  let applied = 0;
  const plugin = { name: 'mut', setup(b) {
    if (mut) b.onLoad({ filter: /src[\\/]lib[\\/]game[\\/].*\.ts$/ }, (a) => {
      if (!a.path.replace(/\\/g, '/').endsWith(mut[0])) return undefined;
      const src = readFileSync(a.path, 'utf8').replace(/\r\n/g, '\n');
      if (src.split(mut[1]).length !== 2) throw new Error('突變錨點不是恰好 1 處：' + mut[1].slice(0, 60));
      applied++;
      return { contents: src.replace(mut[1], () => mut[2]), loader: 'ts' };
    });
  } };
  await build({ stdin: { contents: `export * from '${G}/engine';\nexport { getAIAction } from '${G}/ai';\nexport * as FX from '${G}/effects';`, resolveDir: srcRoot, loader: 'ts' },
    outfile: O, bundle: true, format: 'esm', platform: 'node', target: 'node20', logLevel: 'silent',
    alias: { '$lib': join(srcRoot, 'src/lib'), '$app/paths': S }, nodePaths: [join(ROOT, 'node_modules')], plugins: [plugin] });
  if (mut && applied !== 1) throw new Error('突變沒有套用：' + mut[0]);
  return import(pathToFileURL(O).href);
}

// ── 卡池（真卡＋幾張合成靶）──
const dir = join(ROOT, 'static/cards');
const live = new Set(JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')).map((e) => e.code));
const pool = new Map(), all = [];
for (const f of readdirSync(dir)) {
  if (!f.endsWith('.json') || f === 'index.json' || !live.has(f.slice(0, -5))) continue;
  for (const c of JSON.parse(readFileSync(join(dir, f), 'utf8'))) if (c?.id != null) { pool.set(String(c.id), c); all.push(c); }
}
const HIJ = (c) => ['H', 'I', 'J'].includes(c.regulationMark);
const norm = (s) => s.replace(/[\s\u200c\u200d]/g, '');
const fid = (name, has) => {
  const c = all.find((x) => HIJ(x) && norm(x.name) === norm(name) && (!has || [...(x.abilities ?? []), ...(x.attacks ?? [])].some((a) => a.name === has)));
  if (!c) throw new Error('缺卡 ' + name + '｜' + (has ?? ''));
  return String(c.id);
};
const KANJI = { Grass: '草', Fire: '火', Water: '水', Lightning: '雷', Psychic: '超', Fighting: '鬥', Darkness: '惡', Metal: '鋼' };
const EID = Object.fromEntries(Object.entries(KANJI).map(([k, z]) => [k, String(all.find((c) => c.name === `基本【${z}】能量`).id)]));
const PLAIN = all.filter((c) => HIJ(c) && c.supertype === 'Pokemon' && c.stage === 'Basic' && !(c.abilities ?? []).length && !/ex$/.test(c.name))[0];
const T = { ...PLAIN, id: 'v6771-T', name: '測試靶', hp: '400', weakness: null, resistance: null, abilities: [], attacks: [], tags: [] };
const ATK = { ...T, id: 'v6771-A', name: '測試打手', attacks: [{ name: '測試拳', cost: ['Colorless'], damage: '100', effect: '' }] };
const ATKW = { ...ATK, id: 'v6771-W', pokemonType: 'Water' };
const A30 = { ...T, id: 'v6771-30', name: '三十', hp: '30', attacks: [{ name: '重擊', cost: [], damage: '300', effect: '' }] };
for (const c of [T, ATK, ATKW, A30]) pool.set(c.id, c);

let seq = 0;
const inst = (id, x = {}) => { if (!pool.has(String(id))) throw new Error('no card ' + id); return { iid: 'i' + (++seq), cardId: String(id), damage: 0, energyAttached: [], ...x }; };
const en = (t) => inst(EID[t] ?? EID.Water);
const many = (k, id = T.id) => Array.from({ length: k }, () => inst(id));
const aiOf = (id, name) => pool.get(id).attacks.findIndex((a) => a.name === name);
const cost = (id, i) => (pool.get(id).attacks[i].cost ?? []).map(en);
const hpOf = (id) => Number(pool.get(id).hp);
const rnd = (v, fn) => { const o = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = o; } };
const logs = (s, from = 0) => s.log.slice(from).map((l) => l.message ?? '').join('\n');
const got = (s, i) => 6 - s.players[i].prizes.length;
const field = (s, iid) => s.players.flatMap((p) => [p.active, ...p.bench]).find((c) => c?.iid === iid) ?? null;

/** 每一題一個布林；任何例外＝false（HEAD-FAIL 不可以整支 throw，Rule 41）。 */
function scenarios(M, only) {
  seq = 0;
  const R = {}, why = {};
  const t = (n, fn) => { if (only && !only.test(n)) return; try { const r = fn(); R[n] = r === true; if (r !== true) why[n] = typeof r === 'string' ? r : JSON.stringify(r); } catch (e) { R[n] = false; why[n] = String(e?.message ?? e).slice(0, 200); } };
  const mk = (p0 = {}, p1 = {}, x = {}) => {
    const p = (o, name) => ({ name, hand: [], deck: many(8), discard: [], prizes: many(6), bench: [inst(T.id)], active: inst(T.id), ...o });
    return { phase: 'playing', turnPhase: 'main', activePlayerIndex: 0, firstPlayerIdx: 0, turn: 5, isFirstTurn: false, setupDone: [true, true],
      pendingMulliganDraw: [0, 0], pendingPrizes: [0, 0], pendingSelection: null, activeStadium: null, log: [], players: [p(p0, 'P1'), p(p1, 'P2')], ...x };
  };
  // 每一步都經過一次 JSON（線上對戰換人回答也是同一份資料）
  const act = (s, a) => M.applyAction(JSON.parse(JSON.stringify(s)), a, pool);
  const hit = (s, i = 0) => act(s, { type: 'ATTACK', attackIndex: i });
  const pick = (s, iids) => act(s, { type: 'RESOLVE_SELECTION', selectedIids: iids });
  const ask = (s) => s.pendingSelection?.effectKey ?? null;
  const opt = (s, re) => s.pendingSelection.params.options.find((o) => re.test(o.text)).id;
  const auto = (s, n = 8) => { while (s.pendingSelection && n-- > 0) { const p = s.pendingSelection; const o = p.params?.options;
    s = pick(s, o ? [(o.find((z) => z.id === 'yes') ?? o[0]).id] : p.type === 'deck-search' ? s.players[p.actorIdx].deck.slice(0, 1).map((c) => c.iid)
      : (p.params?.validIids ?? s.players[p.sourcePlayerIdx].bench.map((c) => c.iid)).slice(0, Math.max(1, p.minCount))); } return s; };
  const plain = (e = 1, o = {}) => ({ active: inst(ATK.id, { energyAttached: Array.from({ length: e }, () => en('Fire')) }), ...o });

  // ══ T1 勝負表（自己拿完、對手拿完、自己放不出、對手放不出、結果）══
  const TABLE = [[1, 0, 1, 0, '平'], [0, 1, 0, 1, '平'], [1, 1, 1, 1, '平'], [1, 1, 0, 0, '平'], [0, 0, 1, 1, '平'], [1, 1, 0, 1, '勝'], [1, 0, 1, 1, '勝'],
    [1, 0, 0, 1, '勝'], [1, 1, 1, 0, '敗'], [0, 1, 1, 1, '敗'], [0, 1, 1, 0, '敗']];
  const verdict = (s) => (s.phase !== 'game-over' ? '未終局' : s.isDraw ? '平' : s.winner === 0 ? '勝' : '敗');
  const NEEDLE = fid('穿山王', '反擊針'), GEN = fid('耿鬼ex', '死亡宣告'), ANNI = fid('棄世猴', '同命戰鬥');
  const face = (k) => many(k).map((c, i) => (i ? c : { ...c, faceUp: true }));
  const both = (p0, p1, n0, n1, a, d, mine = 1, pz = many) => mk({ active: a, bench: n0 ? [] : [inst(T.id)], prizes: pz(p0 ? mine : 5) }, { active: d, bench: n1 ? [] : [inst(T.id)], prizes: pz(p1 ? 1 : 5) });
  const PATHS = {
    反擊針: (...r) => hit(both(...r, inst(A30.id), inst(NEEDLE))),
    死亡宣告: (...r) => rnd(0.1, () => hit(both(...r, inst(A30.id), inst(GEN, { damage: 200 }), 2))),
    同命戰鬥: (...r) => hit(both(...r, inst(ANNI, { energyAttached: cost(ANNI, aiOf(ANNI, '同命戰鬥')) }), inst(T.id)), aiOf(ANNI, '同命戰鬥')),
    希望護身符視窗: (...r) => auto(hit(both(...r, inst(A30.id), inst(NEEDLE, { toolAttached: inst(fid('希望護身符')) })))),
    正面朝上的獎賞: (...r) => auto(hit(both(...r, inst(A30.id), inst(NEEDLE), 1, face))),
  };
  for (const [name, f] of Object.entries(PATHS)) t('T1 勝負表 11 格：' + name, () => {
    const bad = TABLE.filter(([p0, p1, n0, n1, e]) => verdict(f(p0, p1, n0, n1)) !== e).map((r) => r.join(''));
    return bad.length === 0 || '不符：' + bad.join('、');
  });

  // ══ T2 障眼法 ══
  const FOX = fid('九尾', '障眼法'); const fox = (o = {}) => inst(FOX, { damage: 100, ...o }); const tool = (n) => ({ toolAttached: inst(fid(n)) });
  const vs = (o, h, a = plain()) => mk(a, { active: fox(o), hand: many(h) });
  t('T2a 幸運頭盔：手牌 3 → 抽成 5 ⇒ 0 張', () => got(hit(vs(tool('幸運頭盔'), 3)), 0) === 0);
  t('T2b 幸運頭盔：手牌 5 → 抽成 7 ⇒ 1 張', () => got(hit(vs(tool('幸運頭盔'), 5)), 0) === 1);
  t('T2c 逆境保險：手牌 2 → 5 ⇒ 0 張；手牌 5 → 8 ⇒ 1 張', () => [2, 5].map((h) => got(hit(vs(tool('逆境保險'), h, { active: inst(ATKW.id, { energyAttached: [en('Fire')] }) })), 0)).join() === '0,1');
  const charm = (h, k) => { let s = hit(vs(tool('希望護身符'), h)); const before = got(s, 0); s = pick(s, s.players[1].deck.slice(0, k).map((c) => c.iid)); return [before, got(s, 0), s._blindKoPrizes === undefined && s._blindKoTaken === undefined]; };
  t('T2d 希望護身符：手牌 2 選 3 張 ⇒ 0 張；選 1 張 ⇒ 1 張；視窗開著時還沒給', () => JSON.stringify([charm(2, 3), charm(2, 1), charm(5, 1)]) === JSON.stringify([[0, 0, true], [0, 1, true], [0, 1, true]]));
  t('T2e 死亡宣告：手牌 5 的九尾 ⇒ 對手 0 張；手牌 3（先拿 2 張獎賞變 5）⇒ 對手 1 張', () => [5, 3].map((h) =>
    got(rnd(0.1, () => hit(mk({ active: inst(FOX, { damage: 10, energyAttached: [en('Fire')] }), hand: many(h) }, { active: inst(GEN, { damage: 270 }) }))), 1)).join() === '0,1');
  t('T2f 沒有抽牌（對照）：手牌 5 ⇒ 0 張、手牌 4 ⇒ 1 張', () => [5, 4].map((h) => got(hit(vs({}, h)), 0)).join() === '0,1');
  const KISS = fid('波克基斯', '奇跡之吻'), UNOWN = fid('未知圖騰', '神秘信號');
  t('T2g 對照：奇跡之吻正面：不可拿時加碼也不給、可拿時 2 張（希望護身符牌庫 0 張）', () => [5, 4].map((h) =>
    got(rnd(0.1, () => hit(mk(plain(1, { bench: [inst(KISS)] }), { active: fox(tool('希望護身符')), hand: many(h), deck: [] }))), 0)).join() === '0,2');
  t('T2h 對照：神秘信號「多獲得」：不可拿時 0 張、可拿時 2 張', () => [5, 4].map((h) => { const i = aiOf(UNOWN, '神秘信號');
    return got(hit(mk({ active: inst(UNOWN, { energyAttached: cost(UNOWN, i) }) }, { active: fox(), hand: many(h) }), i), 0); }).join() === '0,2');
  t('T2i 九尾（備戰）與桃歹郎同時昏厥：最後鎖鏈選完才數手牌（4 → 5 只拿桃歹郎 1 張；5 → 6 共 2 張）', () => [4, 5].map((h) => {
    const c = fid('暴飛龍ex', '廣域爆破'), i = aiOf(c, '廣域爆破');
    let s = hit(mk({ active: inst(c, { energyAttached: cost(c, i) }) }, { bench: [fox(), inst(fid('桃歹郎', '最後鎖鏈'), { damage: 70 })], hand: many(h) }), i);
    s = pick(s, [s.players[1].deck[0].iid]); return got(s, 0); }).join() === '1,2');
  t('T2j 對照：有正面朝上的獎賞：可拿 ⇒ 開取獎視窗；不可拿 ⇒ 不開', () => [4, 5].map((h) => ask(hit(vs({}, h, plain(1, { prizes: face(6) }))))).join() === 'take-prize-choose,');
  t('T2n 死亡宣告打昏九尾＋奇跡之吻正面：手牌 5 ⇒ 0 張（加碼也不給）；手牌 3 ⇒ 2 張', () => [5, 3].map((h) =>
    got(rnd(0.1, () => hit(mk({ active: inst(FOX, { damage: 10, energyAttached: [en('Fire')] }), hand: many(h) }, { active: inst(GEN, { damage: 270 }), bench: [inst(KISS)] }))), 1)).join() === '0,2');
  const last = (k) => { let s = hit(mk({ active: inst(ATK.id, { damage: 380, energyAttached: [en('Fire')] }), bench: [], prizes: many(1) },
    { active: fox({ ...tool('希望護身符'), energyAttached: [inst(fid('扣殺能量'))] }), bench: [], hand: many(2) }));
  const waiting = s.phase === 'playing' && ask(s) === 'search-to-hand-reshuffle' && !/獲勝！/.test(logs(s));
  s = pick(s, s.players[1].deck.slice(0, k).map((c) => c.iid)); return waiting + verdict(s); };
  t('T2k 雙方最後一隻同時昏厥、勝負取決於這張獎賞 ⇒ 等希望護身符選完才判（變 5 張＝平手、4 張＝拿完者勝）', () => last(3) + last(2) === 'true平true勝');
  t('T2l 九尾是最後一隻、勝負已定 ⇒ 當場結束，不留視窗', () => { const s = hit(mk(plain(), { active: fox(tool('希望護身符')), bench: [], hand: many(2) })); return s.phase === 'game-over' && s.winner === 0 && !s.pendingSelection; });
  t('T2m 沒有障眼法（對照）：希望護身符打開視窗時獎賞已經給了、不寫任何障眼法欄位', () => {
    const s = hit(mk(plain(), { active: inst(T.id, { damage: 390, ...tool('希望護身符') }), hand: many(5) }));
    return got(s, 0) === 1 && !('_blindKoPrizes' in s) && !('_blindKoTaken' in s); });

  // ══ T3 放指示物、然後丟棄 ══
  const bombed = (c, i) => { const b = inst(T.id, tool('奢華炸彈')), me = inst(c.id, { energyAttached: cost(String(c.id), i) });
    const s = auto(hit(mk({ active: me }, { active: b }), i)); return { gone: !field(s, me.iid) && !s.players[0].discard.some((x) => x.iid === me.iid), kept: !!field(s, b.iid)?.toolAttached, log: logs(s) }; };
  const seen = new Set(), leave = [], badBomb = [];
  for (const c of all) { if (!HIJ(c) || c.supertype !== 'Pokemon') continue;
    (c.attacks ?? []).forEach((a, i) => {
      if (!/將這隻寶可夢(與附加的卡)?，?(全部)?放回(自己的)?(手牌|牌庫)/.test(a.effect ?? '') || !/\d/.test(a.damage ?? '') || seen.has(c.name + a.name)) return;
      seen.add(c.name + a.name);
      try { const r = bombed(c, i); if (r.gone) leave.push(c.name); if (!r.gone || !r.kept || /反彈 120/.test(r.log)) badBomb.push(c.name + '｜' + a.name); } catch (e) { badBomb.push(c.name + ' ' + e.message); }
    }); }
  t('T3a 依卡面掃出的「自己回手牌／牌庫」招式：奢華炸彈不放、也不丟', () => (badBomb.length === 0 && leave.length >= 11) || `${leave.length} 招；不符：${badBomb.join('、')}`);
  t('T3b 對照：攻擊方還在場 ⇒ 放 12 個、丟棄炸彈', () => { const b = inst(T.id, tool('奢華炸彈')); const s = hit(mk(plain(), { active: b })); return s.players[0].active.damage === 120 && !field(s, b.iid).toolAttached && s.players[1].discard.length === 1; });

  // ══ T4 受傷時順序 ══
  const WHALE = fid('超級暴雪王ex'), DIVER = fid('獵斑魚', '潛者捕捉');
  const ORDER = 'v6771-on-damaged-order';
  const SPIKE = fid('爆焰龜獸', '甲殼刺'), KOF = fid('火箭隊的瓦斯彈', '警備濁霧');
  const fanSpike = (e, dmg = 0, a = plain(e)) => mk(a, { active: inst(SPIKE, { ...tool('手持循環扇'), damage: dmg }) });
  const energyNow = (s) => [s.players[0].active.energyAttached.length, s.players[0].bench[0].energyAttached.length, s.players[0].discard.length].join('');
  for (const [tag, dmg] of [['存活', 0], ['打倒', 100]]) {
    t(`T4a 甲殼刺＋手持循環扇、攻擊方 1 個能量（${tag}）：持有者選；先循環扇 ⇒ 移到備戰、不再開甲殼刺視窗`, () => {
      let s = hit(fanSpike(1, dmg)); if (ask(s) !== ORDER || s.pendingSelection.actorIdx !== 1) return ask(s) ?? '沒問';
      s = pick(s, [opt(s, /循環扇/)]); s = pick(s, [s.pendingSelection.params.options[0].id]); s = pick(s, [s.players[0].bench[0].iid]);
      return (energyNow(s) === '010' && !s.pendingSelection && got(s, 0) === (dmg ? 1 : 0)) || energyNow(s) + ask(s); });
    t(`T4b 同上（${tag}）：先甲殼刺 ⇒ 丟棄、不再開循環扇視窗`, () => { let s = hit(fanSpike(1, dmg)); s = pick(s, [opt(s, /甲殼刺/)]); s = pick(s, [s.players[0].active.energyAttached[0].iid]);
      return (energyNow(s) === '001' && !s.pendingSelection && got(s, 0) === (dmg ? 1 : 0)) || energyNow(s) + ask(s); });
  }
  t('T4c 有招式效果的招式（九尾｜灼燒）也問', () => ask(hit(fanSpike(1, 0, { active: inst(FOX, { energyAttached: [en('Fire')] }) }))) === ORDER);
  t('T4d 對照：攻擊方 2 個能量 ⇒ 不問，兩個視窗都能選', () => { let s = hit(fanSpike(2)); if (ask(s) !== 'cycle-fan-step1-pick-energy') return ask(s);
    s = pick(s, [s.pendingSelection.params.options[0].id]); s = pick(s, [s.players[0].bench[0].iid]); if (ask(s) !== 'spike-shell-discard') return ask(s);
    s = pick(s, [s.players[0].active.energyAttached[0].iid]); return energyNow(s) === '011'; });
  t('T4e 對照：攻擊方沒有備戰（循環扇不發生）⇒ 不問', () => ask(hit(fanSpike(1, 0, plain(1, { bench: [] })))) === 'spike-shell-discard');
  const fog = (o, a = plain(1)) => mk(a, { active: inst(KOF, o), deck: [inst(T.id), inst(T.id), inst(KOF), inst(T.id), inst(KOF)] });
  t('T4f 警備濁霧＋幸運頭盔：先找卡 ⇒ 選完才抽 2 張；先抽 ⇒ 開視窗時已抽 2 張', () => { const s = hit(fog(tool('幸運頭盔'))); if (ask(s) !== ORDER) return ask(s) ?? '沒問';
    const a = pick(s, [opt(s, /警備濁霧/)]), b = pick(s, [opt(s, /幸運頭盔/)]); const n0 = a.players[1].hand.length, n1 = b.players[1].hand.length;
    const done = pick(a, a.players[1].deck.filter((c) => c.cardId === KOF).map((c) => c.iid));
    return (n0 === 0 && n1 === 2 && done.players[1].hand.length === 2 && done.players[1].bench.length === 3 && got(done, 0) === 1) || [n0, n1, done.players[1].hand.length].join(); });
  t('T4g 狙擊路徑（閃焰王牌ex｜石榴石截擊）打倒戰鬥寶可夢也問，選完照樣昏厥拿 1 張', () => { const g = fid('閃焰王牌ex', '石榴石截擊'), i = aiOf(g, '石榴石截擊');
    let s = hit(fog(tool('幸運頭盔'), { active: inst(g, { energyAttached: cost(g, i) }) }), i); s = pick(s, [s.players[1].active.iid]); if (ask(s) !== ORDER) return ask(s) ?? '沒問';
    s = pick(s, [opt(s, /幸運頭盔/)]); s = pick(s, []); return s.players[1].active === null && got(s, 0) === 1; });
  t('T4h 毒刺＋手持循環扇 × 攻擊方的泡沫【水】能量：問；先移走能量 ⇒ 會中毒', () => {
    const bub = inst(fid('泡沫【水】能量')); let s = hit(mk({ active: inst(ATKW.id, { energyAttached: [bub, en('Water')] }) }, { active: inst(fid('羅絲雷朵', '毒刺'), tool('手持循環扇')) }));
    if (ask(s) !== ORDER) return ask(s) ?? '沒問'; s = pick(s, [opt(s, /循環扇/)]); s = pick(s, [bub.iid]); s = pick(s, [s.players[0].bench[0].iid]);
    const a = s.players[0].active; return [a.status, a.secondaryStatus, a.tertiaryStatus].includes('poisoned'); });
  t('T4i 對照：毒刺＋手持循環扇、普通能量 ⇒ 不問', () => ask(hit(mk(plain(1), { active: inst(fid('羅絲雷朵', '毒刺'), tool('手持循環扇')) }))) === 'cycle-fan-step1-pick-energy');
  t('T4j 對照：警備濁霧＋扣殺能量（只放指示物）⇒ 不問', () => ask(hit(fog({ energyAttached: [inst(fid('扣殺能量'))] }))) === 'bench-named-basic-from-deck');
  t('T4k 對照：AI 會回答兩種順序視窗', () => [hit(fanSpike(1)), hit(baton(3))].every((s) => { const a = M.getAIAction(s, pool, s.pendingSelection.actorIdx); return a?.type === 'RESOLVE_SELECTION' && pick(s, a.selectedIids).pendingSelection?.effectKey !== ask(s); }));

  // ══ T5 多獲得 ══
  const KORAI = fid('故勒頓ex', '衝擊打擊'), HYDRA = fid('三首惡龍ex', '貪婪食客');
  const ko = (id, i, p0 = {}, d = {}, atkDmg = hpOf(id) - 110) => hit(mk({ active: inst(id, { damage: atkDmg, energyAttached: cost(id, i) }), ...p0 }, { active: inst(T.id, { damage: 390, ...d }) }), i);
  const kI = aiOf(KORAI, '衝擊打擊'), hI = aiOf(HYDRA, '暗黑啃咬');
  t('T5a 白蕾雅：故勒頓ex 同時被奢華炸彈打昏 ⇒ 仍拿 2 張', () => { const s = ko(KORAI, kI, { teraKoBonusPrizeThisTurn: true }, tool('奢華炸彈')); return s.players[0].active === null && got(s, 0) === 2; });
  t('T5b 對照：白蕾雅沒有炸彈 2 張、沒用白蕾雅 1 張', () => got(ko(KORAI, kI, { teraKoBonusPrizeThisTurn: true }), 0) === 2 && got(ko(KORAI, kI, {}, tool('奢華炸彈')), 0) === 1);
  t('T5c 貪婪食客：自己同時昏厥 ⇒ 仍拿 2 張', () => { const s = ko(HYDRA, hI, {}, tool('奢華炸彈')); return s.players[0].active === null && got(s, 0) === 2; });
  t('T5d 對照：貪婪食客沒有炸彈 2 張；傳說的熔岩洞在場 1 張', () => { const cave = String(all.find((c) => c.name === '傳說的熔岩洞').id);
    return got(ko(HYDRA, hI), 0) === 2 && got(hit(mk({ active: inst(HYDRA, { energyAttached: cost(HYDRA, hI) }) }, { active: inst(T.id, { damage: 390 }) }, { activeStadium: inst(cave) }), hI), 0) === 1; });
  const GLACE = fid('N的捷克羅姆', '撕裂');
  t('T5e 巴貝娜與荷蓮娜：「N的」寶可夢同時昏厥 ⇒ 4 張', () => got(ko(GLACE, aiOf(GLACE, '撕裂'), { bagonElenaThisTurn: true }, tool('奢華炸彈')), 0) === 4);
  t('T5f 白蕾雅 × 走狙擊路徑打倒戰鬥寶可夢的太晶招式', () => { const bad = [];
    for (const [n, a] of [['閃焰王牌ex', '石榴石截擊'], ['三海地鼠ex', '三色炮'], ['甲賀忍蛙ex', '分身連打'], ['沙漠蜻蜓ex', '橄欖石音波'], ['水伊布ex', '重磅驟雨']]) {
      const c = fid(n, a), i = aiOf(c, a); const ex = /ex】/.test(pool.get(c).attacks[i].effect);
      const tid = ex ? String(all.find((x) => HIJ(x) && x.stage === 'Basic' && /ex$/.test(x.name) && !(x.abilities ?? []).length && !x.tags?.includes('太晶') && !x.name.includes('超級')).id) : T.id;
      const run = (f) => { const v = inst(tid, { damage: hpOf(tid) - 10 }); let s = hit(mk({ active: inst(c, { energyAttached: cost(c, i) }), hand: [en('Fire'), en('Fire'), en('Fire')], ...(f ? { teraKoBonusPrizeThisTurn: true } : {}) }, { active: v }), i);
        for (let k = 0; k < 6 && s.pendingSelection; k++) { const p = s.pendingSelection; s = pick(s, p.type.startsWith('opp') ? [v.iid, ...(p.minCount > 1 ? [s.players[1].bench[0].iid] : [])] : (p.params?.validIids ?? s.players[0].hand.map((x) => x.iid)).slice(0, p.maxCount)); }
        return got(s, 0); };
      const [a0, a1] = [run(false), run(true)]; if (a0 !== (ex ? 2 : 1) || a1 !== a0 + 1) bad.push(`${n}｜${a} ${a0}→${a1}`);
    } return bad.length === 0 || bad.join('、'); });

  // ══ T9 獨立審查補的（2026-12-28）══
  //   進階手冊 A-01：步驟 6「受到傷害時才生效的效果」先於步驟 7「昏厥的確認」⇒ 最後一隻瓦斯彈靠警備濁霧補位，不算輸（有沒有招式效果、有沒有道具都一樣）
  const lastFog = (o = {}, deck = [KOF, KOF]) => ({ active: inst(KOF, { damage: hpOf(KOF) - 10, ...o }), bench: [], deck: [...deck.map((id) => inst(id)), ...many(4)] });
  const refill = (s) => { let n = 6; while (s.pendingSelection && n-- > 0) { const p = s.pendingSelection; s = pick(s, p.effectKey === ORDER ? [opt(s, /濁霧/)] : p.effectKey === 'bench-named-basic-from-deck' ? s.players[1].deck.filter((c) => c.cardId === KOF).slice(0, 1).map((c) => c.iid) : p.sourcePlayerIdx === 1 && p.type !== 'deck-search' ? [s.players[1].active.iid] : M.getAIAction(s, pool, p.actorIdx).selectedIids); } return s; };
  t('T9a 最後一隻瓦斯彈被沒有效果的招式打倒：先放瓦斯彈再昏厥 ⇒ 繼續打', () => { const s = refill(hit(mk(plain(1), lastFog()))); return (s.phase === 'playing' && got(s, 0) === 1 && [s.players[1].active, ...s.players[1].bench].filter(Boolean).length === 1) || s.winReason; });
  t('T9b 同上，狙擊路徑（石榴石截擊）', () => { const g = fid('閃焰王牌ex', '石榴石截擊'), i = aiOf(g, '石榴石截擊'); const s = refill(hit(mk({ active: inst(g, { energyAttached: cost(g, i) }) }, lastFog({ damage: 60 })), i)); return s.phase === 'playing' || s.winReason; });
  t('T9c 對照：牌庫裡找不到瓦斯彈 ⇒ 找完照樣判攻擊方勝', () => { let s = hit(mk(plain(1), lastFog({}, []))); if (s.pendingSelection) s = pick(s, []); return (s.phase === 'game-over' && s.winner === 0) || ask(s); });
  t('T9d 對照：備戰有寶可夢 ⇒ 當場昏厥拿獎賞，不延後', () => { const s = hit(mk(plain(1), { ...lastFog(), bench: [inst(T.id)] })); return (got(s, 0) === 1 && !s._pendingAttackKo) || JSON.stringify([got(s, 0), ask(s)]); });
  for (const [n, a] of [['火箭隊的阿柏怪', '旋轉之尾'], ['雷丘', '捲入伏特']]) t(`T9g 群體傷害同時打倒戰鬥場瓦斯彈與全部備戰（${n}｜${a}）⇒ 先補位，繼續打`, () => {
    const g = fid(n, a), i = aiOf(g, a); const lf = lastFog(); const s = refill(hit(mk({ active: inst(g, { energyAttached: cost(g, i) }) }, { ...lf, active: { ...lf.active, damage: hpOf(KOF) - 10 }, bench: [inst(T.id, { damage: hpOf(T.id) - 10 })] }), i));
    return (s.phase === 'playing' && got(s, 0) === 2) || `${s.phase} ${s.winReason} ${got(s, 0)}`; });
  t('T9h 對照：最後一隻瓦斯彈沒被打倒 ⇒ 不延後結算', () => { const s = hit(mk(plain(1), { ...lastFog(), active: inst(KOF) })); if (hpOf(KOF) <= 100) return true; return !s._pendingAttackKo || 'deferred'; });
  t('T9e 最後鎖鏈拿走最後 1 張 ⇒ 希望護身符不再開「必選但沒得選」的視窗', () => { const c = fid('桃歹郎', '最後鎖鏈'); let s = hit(mk(plain(1), { active: inst(c, { damage: hpOf(c) - 10, ...tool('希望護身符') }), deck: many(1) })); if (!s.pendingSelection) return '沒開視窗'; s = pick(s, [s.players[1].deck[0].iid]); return s.pendingSelection?.effectKey !== 'search-to-hand-reshuffle' || '還開著'; });
  t('T9f 戲法舞步第二步（選對手的備戰）AI 與逾時答得出來', () => { const g = fid('超能妙喵', '戲法舞步'), i = aiOf(g, '戲法舞步'); let s = hit(mk({ active: inst(g, { energyAttached: cost(g, i) }) }, { active: inst(T.id, { energyAttached: [en('Fire')] }) }), i); let n = 4; while (s.pendingSelection && s.pendingSelection.effectKey !== 'trick-step-attach' && n-- > 0) s = pick(s, M.getAIAction(s, pool, 0).selectedIids); if (ask(s) !== 'trick-step-attach') return ask(s) ?? '沒開'; const r = M.getAIAction(s, pool, 0).selectedIids; return (r.length === 1 && r[0] === s.players[1].bench[0].iid) || JSON.stringify(r); });
  // ══ T6 昏厥時順序 ══
  const KORD = 'v6771-ko-energy-order';
  function baton(k, extra = [], o = {}) { return mk(plain(), { active: inst(WHALE, { damage: hpOf(WHALE) - 10, energyAttached: [...Array.from({ length: k }, () => en('Water')), ...extra], ...tool('沉重接力棒'), ...o }), bench: [inst(DIVER), inst(T.id)] }); }
  const spread = (s) => pick(s, Array.from({ length: s.pendingSelection.params.totalCount ?? s.pendingSelection.maxCount }, () => s.players[1].bench[1].iid));
  const res6 = (s) => [s.players[1].hand.length, s.players[1].bench[1].energyAttached.length, s.players[1].discard.filter((c) => pool.get(c.cardId).supertype === 'Energy').length, s.pendingSelection ? 1 : 0].join('');
  t('T6a 先接力棒：5 個【水】選 2 個改附，剩下 3 個由潛者捕捉放回手牌', () => { let s = hit(baton(5)); if (ask(s) !== KORD || s.pendingSelection.actorIdx !== 1) return ask(s) ?? '沒問';
    s = pick(s, [opt(s, /接力棒/)]); s = pick(s, s.pendingSelection.params.validIids.slice(0, 2)); s = spread(s); if (ask(s) !== 'diver-catch-confirm') return ask(s); s = pick(s, ['yes']); return res6(s) === '3200' || res6(s); });
  t('T6b 先接力棒全部拿走 ⇒ 潛者捕捉沒有能量、不開視窗', () => { let s = hit(baton(3)); s = pick(s, [opt(s, /接力棒/)]); s = pick(s, s.pendingSelection.params.validIids); s = spread(s); return res6(s) === '0300' || res6(s); });
  t('T6c 先潛者捕捉（是）：【水】回手牌，接力棒只剩【火】可選', () => { let s = hit(baton(2, [en('Fire')])); s = pick(s, [opt(s, /潛者捕捉/)]); s = pick(s, ['yes']); if (s.pendingSelection?.params.validIids.length !== 1) return ask(s) ?? '沒開';
    s = pick(s, s.pendingSelection.params.validIids); s = spread(s); return res6(s) === '2100' || res6(s); });
  t('T6d 先潛者捕捉（否）：能量留給接力棒', () => { let s = hit(baton(3)); s = pick(s, [opt(s, /潛者捕捉/)]); s = pick(s, ['no']); s = pick(s, s.pendingSelection.params.validIids); s = spread(s); return res6(s) === '0300' || res6(s); });
  t('T6e 對照：身上只有【火】能量／沒有接力棒 ⇒ 不問', () => ask(hit(baton(0, [en('Fire')]))) === 'heavy-baton-pick-energies' && ask(hit(baton(2, [], { toolAttached: undefined }))) === 'diver-catch-confirm');
  t('T6f 對照：最後鎖鏈＋希望護身符、死亡宣告＋希望護身符、光子纜線＋希望護身符 ⇒ 不問順序', () => [['桃歹郎', '最後鎖鏈'], ['耿鬼ex', '死亡宣告'], ['密勒頓', '光子纜線']].every(([n, a]) => { const c = fid(n, a);
    let s = rnd(0.9, () => hit(mk(plain(), { active: inst(c, { damage: hpOf(c) - 10, energyAttached: [en('Lightning')], ...tool('希望護身符') }) }))); let n2 = 0; while (s.pendingSelection && n2++ < 6) { if (/order/.test(ask(s))) return false; s = auto(s, 1); } return !s.pendingSelection && got(s, 0) >= 1; }));

  // ══ T7 任意選擇 ══
  t('T7a 希望護身符：牌庫有牌 ⇒ 1～3 張；牌庫 0 張 ⇒ 不開視窗', () => { const v = () => inst(T.id, { damage: 390, ...tool('希望護身符') }); const a = hit(mk(plain(), { active: v() })).pendingSelection, b = hit(mk(plain(), { active: v(), deck: [] })).pendingSelection;
    return a?.minCount === 1 && a?.maxCount === 3 && !b; });

  // ══ T8 古舊能量 ══
  const SHED = fid('脫殼忍者', '脆弱蛻殼'), OLD = () => inst(fid('古舊能量'));
  const exAtk = { ...ATK, id: 'v6771-EX', name: '測試打手ex', subtype: 'ex' }; pool.set(exAtk.id, exAtk);
  const used = (s) => s.ancientEnergyMinusOneUsed?.[1] === true;
  t('T8a 脆弱蛻殼（主傷害）：0 張、古舊能量算用掉', () => { const s = hit(mk({ active: inst(exAtk.id, { energyAttached: [en('Fire')] }) }, { active: inst(SHED, { energyAttached: [OLD()] }) })); return got(s, 0) === 0 && used(s); });
  t('T8b 脆弱蛻殼（中央 koPrizesAdjusted）：0 張、也算用掉', () => { const s = mk({ active: inst(exAtk.id) }, { active: inst(SHED, { energyAttached: [OLD()] }) }); const r = M.FX.koPrizesAdjusted(s, s.players[1].active, pool.get(SHED), 0, 1, pool, true); return r.prizes === 0 && used(r.state); });
  t('T8c 障眼法：0 張、古舊能量算用掉', () => { const s = hit(vs({ energyAttached: [OLD()] }, 5)); return got(s, 0) === 0 && used(s); });
  t('T8d 對照：一般寶可夢少 1 張並用掉；沒有附古舊能量 ⇒ 不動', () => { const f = (e) => hit(mk(plain(), { active: inst(T.id, { damage: 390, energyAttached: e }) })); const a = f([OLD()]), b = f([]); return got(a, 0) === 0 && used(a) && got(b, 0) === 1 && !used(b); });
  return { R, why };
}

// ══ 本版 ══
const CUR = await load(ROOT);
const cur = scenarios(CUR);
console.log('【本版】');
for (const [n, v] of Object.entries(cur.R)) ok(n, v, cur.why[n]);

// ══ 掃描型守衛 ══
console.log('【掃描】');
{
  const FX = CUR.FX, texts = (c) => [...(c.abilities ?? []).map((a) => [a.name, a.effect ?? '']), ...(c.supertype === 'Pokemon' ? [] : [[c.name, c.rulesText ?? '']])];
  const cards = all.filter(HIJ);
  // S1：四張登記表的每一個名字都有分類；卡面寫「受到對手的寶可夢招式的傷害時」的卡都在分類表裡（果實類「那個傷害 -60」是減傷，不在此列）
  const regs = [FX.TOOL_ON_DAMAGED, FX.SPECIAL_ENERGY_ON_DAMAGED, FX.PASSIVE_RETALIATION, FX.PASSIVE_ON_DAMAGED].flatMap((m) => [...m.keys()]);
  const missing = regs.filter((n) => !FX.ON_DAMAGED_TOUCH[n]);
  ok(`S1 受傷時效果的登記表 ${regs.length} 個全部有分類`, regs.length >= 18 && missing.length === 0, missing.join('、'));
  const SEP = new Set(['龐克頭盔', '頭蓋尖刺']);   // 只放指示物、另有專屬步驟（punk-helmet／inherent）
  const byText = [...new Set(cards.flatMap((c) => texts(c).filter(([, x]) => /受到對手的(寶可夢|「超級進化寶可夢【ex】」).{0,12}招式的傷害時/.test(x) && !/那個傷害/.test(x)).map(([n]) => n)))];
  const lost = byText.filter((n) => !FX.ON_DAMAGED_TOUCH[n] && !SEP.has(n));
  ok(`S2 卡面「受到…招式的傷害時」${byText.length} 種都已分類`, byText.length >= 18 && lost.length === 0, lost.join('、'));
  // S3：「放置…傷害指示物。然後，將這張卡丟棄」的道具
  const thenDiscard = [...new Set(cards.filter((c) => c.subtype === 'PokemonTool' && /傷害指示物。然後，將這張卡丟棄/.test(c.rulesText ?? '')).map((c) => c.name))].sort();
  ok('S3 「放指示物。然後，將這張卡丟棄」的道具只有奢華炸彈、豪邁炸彈（新卡要走 placeCountersThenDiscardTool）', thenDiscard.join() === ['奢華炸彈', '豪邁炸彈'].sort().join(), thenDiscard.join());
  // S4：昏厥時會動身上能量的效果
  const koEnergy = [...new Set(cards.flatMap((c) => texts(c).filter(([, x]) => /【昏厥】時/.test(x) && /身上附加的/.test(x)).map(([n]) => n)))].sort();
  ok('S4 昏厥時會動「身上附加的能量」的效果都在順序判斷裡', koEnergy.join() === ['光子纜線', '沉重接力棒', '潛者捕捉'].sort().join(), koEnergy.join());
  // S5：「多獲得」獎賞的來源
  const more = [...new Set(cards.flatMap((c) => [...texts(c), ...(c.attacks ?? []).map((a) => [a.name, a.effect ?? ''])].filter(([, x]) => /多獲得\d張獎賞卡/.test(x)).map(([n]) => n)))].sort();
  ok('S5 「多獲得 N 張獎賞卡」的來源清單（新卡要接到中央判準）', more.join() === ['多餘花粉', '奇跡之吻', '巴貝娜與荷蓮娜', '白蕾雅', '神秘信號', '貪婪食客'].sort().join(), more.join());
  // S6：從牌庫「任意選擇」的招式與訓練家：開出的視窗至少選 1 張。例外：完全體攪拌器（站長 v6.126 維持可選 0）
  const bad = [], names = new Set(); let n = 0; seq = 100000;
  const p = (o, name) => ({ name, hand: [], deck: many(8), discard: many(3), prizes: many(6), bench: [inst(T.id)], active: inst(T.id), ...o });
  const base = (o) => ({ phase: 'playing', turnPhase: 'main', activePlayerIndex: 0, firstPlayerIdx: 0, turn: 5, isFirstTurn: false, setupDone: [true, true], pendingPrizes: [0, 0], pendingSelection: null, log: [], players: [p(o, 'P1'), p({}, 'P2')] });
  const minOf = (s) => { for (let k = 0; k < 3 && s.pendingSelection?.type === 'modal-choice'; k++) s = CUR.applyAction(s, { type: 'RESOLVE_SELECTION', selectedIids: [(s.pendingSelection.params.options.find((o) => /yes|use/.test(o.id)) ?? s.pendingSelection.params.options[0]).id] }, pool); return s.pendingSelection; };
  for (const c of cards) {
    const see = (key, mkS) => { if (names.has(key)) return; names.add(key); n++; const o = Math.random; let k = 0; const s0 = mkS(); Math.random = () => (k++ < 1 ? 0.1 : 0.9);
      try { const sel = minOf(s0()); if (!sel || sel.minCount < 1) bad.push(key + (sel ? ' min=' + sel.minCount : ' 沒開視窗')); } catch (e) { bad.push(key + ' ' + e.message); } finally { Math.random = o; } };
    (c.attacks ?? []).forEach((a, i) => { if (/從(自己的)?牌庫任意選擇/.test(a.effect ?? '')) see(c.name + '｜' + a.name, () => { const s = base({ active: inst(c.id, { energyAttached: (a.cost ?? []).map(en) }) }); return () => CUR.applyAction(s, { type: 'ATTACK', attackIndex: i }, pool); }); });
    if (c.supertype === 'Trainer' && c.subtype !== 'PokemonTool' && c.name !== '完全體攪拌器' && /從自己的牌庫任意選擇/.test(c.rulesText ?? '')) see(c.name, () => { const h = inst(c.id); const s = base({ hand: [h] }); return () => CUR.applyAction(s, { type: 'PLAY_TRAINER', iid: h.iid }, pool); });
  }
  ok(`S6 從牌庫「任意選擇」的招式與訓練家 ${n} 種都必選至少 1 張`, n >= 14 && bad.length === 0, bad.join('、'));
}

// ══ HEAD-FAIL ══
console.log('【HEAD-FAIL：v6.769】');
const CONTROL = /對照|^T2f|^T2l|^T2m|^T3b|^T5b|^T5d|^T5e/;
if (!hasBaseCommit(ROOT, BASE_SHA)) shallowSkip('v6771-a HEAD-FAIL', BASE_SHA);
else {
  const bd = mkdtempSync(join(tmpdir(), 'v6771a-base-')); tmps.push(bd);
  extractBaseArchive(ROOT, BASE_SHA, ['src'], bd);
  const old = scenarios(await load(bd));
  for (const n of Object.keys(cur.R)) {
    if (CONTROL.test(n)) ok('正對照（舊版也綠）' + n, old.R[n] === true, old.why[n]);
    else ok('舊版紅：' + n, old.R[n] === false);
  }
}

// ══ 突變 ══
console.log('【突變】');
const MUT = [
  ['勝負表：自己放不出就平手', ['game/engine.ts', 'if (noMon[w] && !noMon[1 - w]) {', 'if (noMon[w]) {'], /^T1/],
  ['死亡宣告：先寫終局、不拿獎賞', ['game/effects.ts', "  s = addPendingPrize(s, attackerIdx, prizes, pool);\n  if (!deferVerdict && isActive && newDef.bench.length === 0) {", "  if (!deferVerdict && isActive && newDef.bench.length === 0) {"], /^T1 .*死亡宣告/],
  ['障眼法：數手牌不扣掉剛拿的獎賞', ['game/effects.ts', "(state._blindKoTaken?.[ownerIdx === 0 ? 'p1' : 'p2'] ?? 0) === 5", '0 === 5'], /^T2e/],
  ['障眼法：不等視窗解完就結算', ['game/engine.ts', '} else if (next._blindKoPrizes && (!next.pendingSelection || _v6771Over)) {', '} else if (next._blindKoPrizes) {'], /^T2d/],
  ['障眼法：奇跡之吻不併進同一筆', ['game/effects.ts', 's = addKoBonusPrize(s, attackerIdx, 1, true, pool);', 's = addPendingPrize(s, attackerIdx, 1, pool);'], /^T2n/],
  ['障眼法：勝負不等這一筆', ['game/engine.ts', '_v6771Over && blindKoVerdictOpen(next);', 'false;'], /^T2k/],
  ['炸彈：攻擊方不在也照丟', ['cards/tools.ts', '  if (!state.players[aIdx].active) return state;\n  state = updatePlayer(state, aIdx, p => ({ ...p, active: { ...p.active!, damage: p.active!.damage + counters * 10 } }));', '  state = updatePlayer(state, aIdx, p => (p.active ? { ...p, active: { ...p.active, damage: p.active.damage + counters * 10 } } : p));'], /^T3a/],
  ['受傷時：永遠不問順序', ['game/engine.ts', "onDamagedConflict(v, rec, loc, pool, onBench).length >= 2);", "onDamagedConflict(v, rec, loc, pool, onBench).length >= 99);"], /^T4a/],
  ['受傷時：能量夠也問', ['game/engine.ts', 'if (atk && energy.length > atk.energyAttached.length)', 'if (atk && energy.length > 1)'], /^T4d/],
  ['受傷時：選了也照預設順序跑', ['game/engine.ts', 'if (rec.pick !== undefined) only = rec.pick;', "if (rec.pick !== undefined) only = undefined;"], /^T4b/],
  ['多獲得：改看此刻場上的攻擊方', ['game/effects.ts', "const effective = wasEffectiveAtDeclaration(state, takerIdx, '貪婪食客', attackerIid) ?? ", 'const effective = '], /^T5c/],
  ['多獲得：狙擊路徑不算', ['game/effects.ts', 'if (koByAttackDamage) for (const m of attackerKoBonusPrizes(', 'if (false) for (const m of attackerKoBonusPrizes('], /^T5f/],
  ['昏厥時：不排順序', ['game/engine.ts', 'next = arrangeKoEnergyOrder(next);', ''], /^T6a/],
  ['昏厥時：接力棒候選不重算', ['cards/tools.ts', '  const left = koEnergyStillInDiscard(state, sel);\n  if (left.length === 0) return { state: addLog(state, \'沉重接力棒', '  const left = sel.params?.validIids as string[];\n  if (left.length === 0) return { state: addLog(state, \'沉重接力棒'], /^T6c/],
  ['希望護身符可選 0', ['cards/tools.ts', 'minCount: 1, maxCount: Math.min(3, state.players[dIdx].deck.length)', 'minCount: 0, maxCount: Math.min(3, state.players[dIdx].deck.length)'], /^T7a/],
  ['古舊能量：脆弱蛻殼時不算用掉（主傷害）', ['game/engine.ts', 'if (ancientEnergyJustUsed) newState', 'if (ancientEnergyJustUsed && !preventPrizeAll) newState'], /^T8a/],
];
for (const [name, mut, re] of MUT) {
  try { const r = scenarios(await load(ROOT, mut), re).R; const red = Object.keys(r).filter((k) => r[k] === false); ok(`${name} ⇒ ${re.source} 要紅`, red.some((k) => re.test(k)), '紅：' + red.join('、')); }
  catch (e) { ok(name, false, e.message); }
}

console.log(`\n=== v6.771 A 組（昏厥、獎賞、受傷時效果）：${pass} PASS / ${fail} FAIL ===`);
console.log('=== SCRIPT-END v6771-a-ko-prize-damaged ===');
process.exit(fail ? 1 : 0);
