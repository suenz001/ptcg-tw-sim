#!/usr/bin/env node
/**
 * v6.771 B 組守衛：招式的九題規則修正（站長 2026-12-27 逐題判定）。
 *   每一條都用真的 applyAction 跑；`base` 欄位＝在 BASE（v6.769）上應有的結果：
 *     false ⇒ 舊版必須是紅的（HEAD-FAIL）；true ⇒ 對照組，舊版也是綠的。
 *   最後一段是突變：把修正拿掉，指名的條目必須翻紅。
 */
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';
import { extractBaseArchive, linkBaseModules } from './lib/base-archive.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE_SHA = '912cc945416e63a6c72eaca97dd2f4fb6b356a52';
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' — ' + x : '')); } };

// ── 卡池 ─────────────────────────────────────────────────────────────────────
const dir = join(ROOT, 'static/cards');
const live = new Set(JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')).map((e) => e.code));
const pool = new Map(), all = [];
for (const f of readdirSync(dir)) {
  if (!f.endsWith('.json') || f === 'index.json' || !live.has(f.slice(0, -5))) continue;
  for (const c of JSON.parse(readFileSync(join(dir, f), 'utf8'))) if (c?.id != null) { pool.set(String(c.id), c); all.push(c); }
}
const HIJ = all.filter((c) => ['H', 'I', 'J'].includes(c.regulationMark));
const card = (name, sub) => {
  const c = HIJ.find((x) => x.name === name && (!sub || (x.attacks ?? []).concat(x.abilities ?? []).some((a) => a.name === sub)));
  if (!c) throw new Error('卡池找不到 ' + name + (sub ? '｜' + sub : ''));
  return c;
};
const KANJI = { Grass: '草', Fire: '火', Water: '水', Lightning: '雷', Psychic: '超', Fighting: '鬥', Darkness: '惡', Metal: '鋼' };
const EID = {};
for (const [k, z] of Object.entries(KANJI)) EID[k] = String(all.find((c) => c.supertype === 'Energy' && c.name === `基本【${z}】能量`).id);
// 靶：合成卡（HP 400、沒有弱點／抵抗力／特性）
const PLAIN = HIJ.find((c) => c.supertype === 'Pokemon' && c.stage === 'Basic' && !(c.abilities ?? []).length && !/ex$/.test(c.name));
const TARGET = { ...PLAIN, id: 'v6771-T', name: '測試靶', hp: 400, pokemonType: 'Colorless', weakness: null, resistance: null, abilities: [], attacks: [], tags: [] };
pool.set(TARGET.id, TARGET);

// ── 盤面 ─────────────────────────────────────────────────────────────────────
let seq = 0;
const inst = (c, x = {}) => ({ iid: 'i' + (++seq), cardId: String(typeof c === 'object' ? c.id : c), damage: 0, energyAttached: [], evolvedFromStack: [], ...x });
const en = (...ts) => ts.flatMap((t) => { const [k, n] = t.split('*'); return Array.from({ length: Number(n ?? 1) }, () => inst(EID[k])); });
/** 附滿 8 種基本能量各 5 張（只是要付得出費用） */
const RICH = () => en(...Object.keys(EID).map((k) => k + '*5'));
const tgt = (x) => inst(TARGET, x);
const P = (o) => ({ name: '', active: null, bench: [], hand: [], deck: Array.from({ length: 20 }, () => inst(PLAIN)), discard: [], prizes: Array.from({ length: 6 }, () => inst(PLAIN)), abilityNamesUsedThisTurn: [], ...o });
const game = (me, opp, x = {}) => ({
  phase: 'playing', turnPhase: 'main', activePlayerIndex: 0, firstPlayerIdx: 0, turn: 7, isFirstTurn: false, log: [], pendingSelection: null,
  setupDone: [true, true], pendingMulliganDraw: [0, 0], pendingPrizes: [0, 0], activeStadium: null,
  players: [P({ name: '甲', active: tgt(), ...me }), P({ name: '乙', active: tgt(), bench: [tgt()], ...opp })], ...x,
});
/** 固定擲幣：heads=true 全部正面 */
const coin = (heads, fn) => { const o = Math.random; Math.random = () => (heads ? 0.1 : 0.9); try { return fn(); } finally { Math.random = o; } };

/** 把整套條目對某一份引擎跑一次，回傳 名稱 → true／false／錯誤字串 */
function suite(M) {
  const out = new Map(), base = new Map(), info = new Map();
  const t = (name, baseExpect, fn) => {
    base.set(name, baseExpect);
    try { const r = fn(); out.set(name, r === true); if (r !== true) info.set(name, JSON.stringify(r)); } catch (e) { out.set(name, false); info.set(name, String(e?.message ?? e).slice(0, 160)); }
  };
  const act = (s, a, heads = false) => coin(heads, () => M.applyAction(s, a, pool));
  const atkIdx = (s, name) => { const p = s.players[s.activePlayerIndex].active; const i = M.getEffectiveAttacks(s, p, pool).findIndex((e) => e.atk.name === name); if (i < 0) throw new Error('沒有招式 ' + name); return i; };
  const attack = (s, name, heads = false, x = {}) => act(s, { type: 'ATTACK', attackIndex: atkIdx(s, name), ...x }, heads);
  const pick = (s, iids, heads = false) => act(s, { type: 'RESOLVE_SELECTION', selectedIids: iids, senderIdx: s.pendingSelection.actorIdx, pendingToken: s.pendingSelection.token }, heads);
  const logs = (s) => s.log.map((l) => String(l?.message ?? l?.text ?? l)).join('\n');
  const ownBench = (s, i) => s.players[0].bench.find((b) => b.iid === i.iid);
  const eq = (a, b) => (JSON.stringify(a) === JSON.stringify(b) ? true : { got: a, want: b });

  // ══ 第 5、⑨ 題：自己的招式打到自己的備戰 ═══════════════════════════════════
  {
    /** 會打自己備戰的招式：[卡名, 招式, 傷害, 需要先有傷害指示物, 要選] */
    const OWN = [
      ['薩戮德', '後投', 30, 0, 1], ['臭臭花', '灑口水', 20], ['掘地兔', '地震', 30], ['雷電獸', '閃光衝擊', 40, 0, 1], ['土地雲', '地震', 10],
      ['河馬獸', '大沙風暴', 40, 10], ['雷丘', '捲入伏特', 50, 10], ['赫普的沙螺蟒', '大地裂破', 20], ['固拉多', '大地裂破', 20], ['焚焰蚣', '燃燒熱浪', 30],
      ['麒麟奇', '雙向頭擊', 10, 0, 1], ['電飛鼠', '天空波', 10], ['穿山王', '地震', 10],
    ];
    const hit = ([c, a, , pre = 0, sel], victim, heads) => {
      if (pre) victim.damage = Math.max(victim.damage, pre);
      const v0 = victim.damage;
      let s = game({ active: inst(card(c, a), { energyAttached: RICH() }), bench: [victim, tgt({ damage: pre })] }, {});
      s = attack(s, a, heads);
      if (sel) s = pick(s, [victim.iid], heads);
      const now = ownBench(s, victim);
      return { d: now ? now.damage - v0 : 'KO', s };
    };
    // 掃描：卡面寫「自己（或雙方）的…備戰…受到 N 點傷害」的招式都要在上面的清單
    const face = [...new Set(HIJ.flatMap((c) => (c.attacks ?? []).filter((a) => /(自己|雙方)的[^。]*(備戰寶可夢|所有寶可夢)[^。]*受到\d+點傷害/.test((a.effect ?? '').replace(/對手的[^。]*受到\d+點傷害/g, ''))).map((a) => c.name + '|' + a.name)))].sort();
    t('5-0 掃描：會打自己備戰的招式清單與卡面一致', true, () => eq(face, OWN.map((o) => o[0] + '|' + o[1]).sort()));
    const tera = () => inst(HIJ.find((c) => (c.tags ?? []).includes('太晶') && Number(c.hp) >= 200));
    const bad = (mk, heads, want) => OWN.filter((o) => hit(o, mk(), heads).d !== (typeof want === 'function' ? want(o) : want)).map((o) => o[0]);
    t('5-1 太晶在自己備戰：13 招都不受傷', false, () => eq(bad(tera, false, 0), []));
    t('5-2 擲幣免傷（變隱龍｜躲藏高手）：正面 ⇒ 13 招都 0', false, () => eq(bad(() => inst(card('變隱龍', '躲藏高手')), true, 0), []));
    t('5-3 對照：反面 ⇒ 照受', true, () => eq(bad(() => inst(card('變隱龍', '躲藏高手')), false, (o) => o[2]), []));
    t('5-4 擲幣免傷（奇諾栗鼠ex｜順滑大衣）：正面 ⇒ 13 招都 0', false, () => eq(bad(() => inst(card('奇諾栗鼠ex', '順滑大衣')), true, 0), []));
    t('5-5 吉雉雞｜腎上腺費洛蒙：附【惡】才擲幣', false, () => eq([hit(OWN[2], inst(card('吉雉雞', '腎上腺費洛蒙'), { energyAttached: en('Darkness') }), true).d, hit(OWN[2], inst(card('吉雉雞', '腎上腺費洛蒙')), true).d], [0, 30]));
    t('5-6 減傷（超級蒂安希ex｜鑽石膜 -30）：13 招', false, () => eq(bad(() => inst(card('超級蒂安希ex', '鑽石膜')), false, (o) => Math.max(0, o[2] - 30)), []));
    t('5-7 對照：沒有特性的寶可夢照受', true, () => eq(bad(() => tgt(), true, (o) => o[2]), []));
    // 寫明「對手的」：不生效
    const withSide = (names, victim, x = {}) => {
      const g = game({ active: inst(card('焚焰蚣', '燃燒熱浪'), { energyAttached: RICH() }), bench: [victim, ...names.map((n) => inst(card(...n)))] }, {}, x);
      Object.assign(g.players[0], x.me ?? {});
      const s = attack(g, '燃燒熱浪', true);
      return ownBench(s, victim)?.damage ?? 'KO';
    };
    t('5-8 寫明「對手的」不生效：齒輪塗層', false, () => eq(withSide([['齒輪怪', '齒輪塗層']], tgt({ energyAttached: en('Metal') })), 30));
    t('5-9 寫明「對手的」不生效：守護之鐘', false, () => eq(withSide([['青銅鐘', '守護之鐘']], tgt()), 30));
    t('5-10 寫明「對手的」不生效：花之帷幔、球形盾牌', true, () => eq([withSide([['謝米', '花之帷幔']], tgt()), withSide([['蟲甲聖', '球形盾牌']], tgt())], [30, 30]));
    t('5-11 寫明「對手的」不生效：大鋼蛇｜高密度盔甲（HP 全滿）', false, () => {
      const v = inst(card('大鋼蛇', '高密度盔甲'));
      return eq(hit(OWN[9], v, false).d, 30);
    });
    t('5-12 寫明「對手的」不生效：石之洞窟', false, () => {
      const v = inst(HIJ.find((c) => c.supertype === 'Pokemon' && c.name.startsWith('大吾的') && Number(c.hp) > 100 && !(c.tags ?? []).includes('太晶')));
      return eq(withSide([], v, { activeStadium: inst(card('石之洞窟')) }), 30);
    });
    // ⑨ 防止昏厥
    const low = (c, left) => inst(c, { damage: Number(c.hp) - left });
    t('9-1 棄世猴｜不朽身軀：自己的招式打到昏厥，正面 ⇒ 剩 10', false, () => { const c = card('棄世猴', '不朽身軀'); return eq(hit(OWN[2], low(c, 10), true).s.players[0].bench[0]?.damage, Number(c.hp) - 10); });
    t('9-2 棄世猴：反面 ⇒ 昏厥，對手拿 1 張', true, () => { const r = hit(OWN[2], low(card('棄世猴', '不朽身軀'), 10), false); return eq([r.d, r.s.players[1].prizes.length, r.s.players[0].prizes.length], ['KO', 5, 6]); });
    t('9-3 超級摔角鷹人ex｜堅忍之軀：正面 ⇒ 剩 10', false, () => { const c = card('超級摔角鷹人ex', '堅忍之軀'); return eq(hit(OWN[2], low(c, 10), true).s.players[0].bench[0]?.damage, Number(c.hp) - 10); });
    t('9-4 岩殿居蟹｜結實：HP 不滿 ⇒ 照樣昏厥', true, () => eq(hit(OWN[2], low(card('岩殿居蟹', '結實'), 10), true).d, 'KO'));
    t('9-5 岩殿居蟹｜結實：HP 全滿被一擊打倒 ⇒ 剩 10', false, () => {
      const c = { ...card('岩殿居蟹', '結實'), id: 'v6771-crab', hp: 30 }; pool.set(c.id, c);
      return eq(hit(OWN[2], inst(c), false).s.players[0].bench[0]?.damage, 20);
    });
    t('9-6 倖存鍛鍊器寫「對手的」⇒ 自己的招式不生效', true, () => {
      const c = { ...TARGET, id: 'v6771-t30', hp: 30 }; pool.set(c.id, c);
      return eq(hit(OWN[2], inst(c, { toolAttached: inst(card('倖存鍛鍊器')) }), false).d, 'KO');
    });
    t('5-13 雙方同時受傷：對手的備戰照樣走對手側管線', true, () => {
      const c = inst(card('變隱龍', '躲藏高手'));
      let s = game({ active: inst(card('臭臭花', '灑口水'), { energyAttached: RICH() }), bench: [tgt()] }, { bench: [c] });
      s = attack(s, '灑口水', true);
      return eq([s.players[0].bench[0].damage, s.players[1].bench[0].damage], [20, 0]);
    });
    t('5-14 隨風球｜一同爆炸：自己備戰的飄飄球受 30、戰鬥場的隨風球弱點相符受 60', false, () => {
      const a = inst(card('隨風球', '一同爆炸'), { energyAttached: RICH(), weaknessOverrideTypeThisTurn: card('隨風球', '一同爆炸').pokemonType });
      const b = inst(card('飄飄球'));
      const s = attack(game({ active: a, bench: [b] }, {}), '一同爆炸');
      return eq([s.players[0].active?.damage, ownBench(s, b)?.damage], [60, 30]);
    });
    // 名單守衛：特性卡面「受到招式的傷害」沒寫「對手的」⇔ OWN_ATTACK_COVERED_ABILITIES
    t('5-15 名單與卡面一致（受到招式的傷害、沒寫「對手的」）', false, () => {
      const f = [...new Set(HIJ.flatMap((c) => (c.abilities ?? []).filter((a) => /受到招式的傷害/.test(a.effect ?? '')).map((a) => a.name)))].sort();
      return eq([...M.OWN_ATTACK_COVERED_ABILITIES].sort(), f);
    });
    t('5-16 傷害預估：備戰有擲幣免傷的寶可夢，對對手的傷害仍是固定值', true, () => {
      const s = game({ active: inst(card('掘地兔', '地震'), { energyAttached: RICH() }), bench: [inst(card('變隱龍', '躲藏高手'))] }, {});
      const e = M.estimateAttackDamage(s, atkIdx(s, '地震'), pool);
      return eq([e.kind, e.value ?? [e.min, e.max]], ['exact', 140]);
    });
  }

  // ══ 第 17 題：自己的招式打到自己的戰鬥場要算弱點・抵抗力 ════════════════════
  {
    // 掃描：所有「這隻寶可夢（也）受到 N 點傷害」的招式
    const SELF = HIJ.flatMap((c) => (c.attacks ?? []).filter((a) => /這隻寶可夢也?受到(\d+點|這隻寶可夢身上放置的傷害指示物的數量×10點)傷害/.test(a.effect ?? '')).map((a) => [c, a]));
    const run = ([c, a], x) => {
      const big = { ...c, id: 'v6771-self-' + c.id, hp: 900 }; pool.set(big.id, big);
      const me = inst(big, { energyAttached: RICH(), damage: a.name === '先鋒拳' ? 20 : 0, ...x });
      let s = game({ active: me, bench: [tgt()], hand: Array.from({ length: 10 }, () => inst(PLAIN)) }, {});
      // 「若希望」型（蠻力、極限俯衝）：選擇發動
      const optIn = M.ATTACK_PRE_DISCARD_CHOICE.get(c.name + '|' + a.name) ? { discardedEnergyIids: [me.energyAttached[0].iid] } : {};
      s = attack(s, a.name, false, optIn);
      return s.players[0].active.damage - me.damage;
    };
    const printed = (a) => Number((a.effect.match(/這隻寶可夢也?受到(\d+)點傷害/) ?? [0, 20])[1]);
    t(`17-1 全部 ${SELF.length} 個自傷招式：弱點＝自己的屬性 ⇒ ×2`, false, () => (SELF.length > 150 ? eq(SELF.filter((x) => run(x, { weaknessOverrideTypeThisTurn: x[0].pokemonType }) !== printed(x[1]) * 2).map((x) => x[0].name + '|' + x[1].name), []) : { n: SELF.length }));
    t('17-2 對照：沒有改弱點 ⇒ 照卡面', true, () => eq(SELF.filter((x) => run(x, {}) !== printed(x[1])).map((x) => x[0].name + '|' + x[1].name), []));
    t('17-3 密勒頓｜打雷，上回合被皮卡丘｜覆蓋伏特打過 ⇒ 自傷 60', false, () => {
      const m = inst(card('密勒頓', '打雷'), { energyAttached: RICH() });
      let s = game({ active: m, bench: [tgt()] }, { active: inst(card('皮卡丘', '覆蓋伏特'), { energyAttached: RICH() }) }, { activePlayerIndex: 1 });
      s = attack(s, '覆蓋伏特'); const d0 = s.players[0].active.damage;
      s = act(s, { type: 'END_TURN' });
      s = attack(s, '打雷');
      return eq(s.players[0].active ? s.players[0].active.damage - d0 : 'KO', 60);
    });
    t('17-4 抵抗力與自己的屬性相同 ⇒ -30', false, () => {
      const c = { ...card('密勒頓', '打雷'), id: 'v6771-res', resistance: { type: 'Lightning', value: '-30' } }; pool.set(c.id, c);
      return eq(attack(game({ active: inst(c, { energyAttached: RICH() }), bench: [tgt()] }, {}), '打雷').players[0].active.damage, 0);
    });
    t('17-5 弱點消除（金屬防禦強化）⇒ 不算弱點', true, () => {
      const c = card('密勒頓', '打雷');
      return eq(attack(game({ active: inst(c, { energyAttached: RICH(), weaknessOverrideTypeThisTurn: 'Lightning', weaknessDisabledThisTurn: true }), bench: [tgt()] }, {}), '打雷').players[0].active.damage, 30);
    });
    t('17-6 混亂的 30 點不算弱點', true, () => {
      const c = card('密勒頓', '打雷');
      return eq(attack(game({ active: inst(c, { energyAttached: RICH(), status: 'confused', weaknessOverrideTypeThisTurn: 'Lightning' }), bench: [tgt()] }, {}), '打雷', false).players[0].active.damage, 30);
    });
    t('17-7 波盪水｜蜿蜒割裂是放置傷害指示物 ⇒ 不算弱點', true, () => {
      const c = card('波盪水', '蜿蜒割裂');
      return eq(attack(game({ active: inst(c, { energyAttached: RICH(), weaknessOverrideTypeThisTurn: c.pokemonType }), bench: [tgt()] }, {}), '蜿蜒割裂', false, { discardedEnergyIids: ['c1', 'c2'] }).players[0].active.damage, 20);
    });
  }
  // ══ 第 7 題：自我互換招式換上場後要詢問上場時特性 ═══════════════════════════
  const ASK = 'resolve-promote-active-ability-prompt';
  {
    // 掃描：卡面「將這隻寶可夢與備戰（區的…）寶可夢互換」的全部招式
    const SWAP = [...new Map(HIJ.flatMap((c) => (c.attacks ?? []).filter((a) => /將這隻寶可夢與備戰.{0,8}寶可夢互換/.test(a.effect ?? '')).map((a) => [c.name + '|' + a.name, [c, a]]))).values()];
    /** 用掉所有視窗，回報有沒有問上場時特性；picks 可指定某個 effectKey 要送什麼 */
    const drive = (s, inIid, picks = {}) => {
      let asked = false; const order = [];
      for (let i = 0; i < 10 && s.pendingSelection; i++) {
        const p = s.pendingSelection; order.push(p.effectKey);
        if (p.effectKey === ASK) { asked = true; break; }
        const list = p.params?.validIids ?? (/bench/.test(p.type) ? s.players[p.sourcePlayerIdx].bench.map((b) => b.iid) : []);
        const sel = picks[p.effectKey] ?? (list.includes(inIid) ? [inIid] : list.slice(0, Math.max(1, p.minCount)));
        const n = pick(s, sel); if (n === s || n.pendingSelection?.token === p.token) throw new Error('視窗沒有前進 ' + p.effectKey);
        s = n;
      }
      return { asked, order, s };
    };
    const swapRun = ([c, a], incoming, oppX = {}) => {
      const inn = inst(incoming);
      const s = attack(game({ active: inst(c, { energyAttached: RICH() }), bench: [inn, tgt()], deck: [...en('Grass*3'), ...Array.from({ length: 5 }, () => inst(PLAIN))], discard: en('Metal*2'), hand: en('Lightning*2') }, oppX), a.name);
      return { ...drive(s, inn.iid), inn };
    };
    const dragonite = card('遠古巨蜓ex', '振翅高飛');
    // 伏特替換限定換上【雷】寶可夢 ⇒ 用改成【雷】的複本
    const yanLightning = { ...dragonite, id: 'v6771-yan-L', pokemonType: 'Lightning' }; pool.set(yanLightning.id, yanLightning);
    const forAtk = (x) => (/【雷】寶可夢互換/.test(x[1].effect) ? yanLightning : dragonite);
    t(`7-1 掃描：全部 ${SWAP.length} 個自我互換招式，換上遠古巨蜓ex ⇒ 都會詢問振翅高飛`, false, () => (SWAP.length >= 25 ? eq(SWAP.filter((x) => !swapRun(x, forAtk(x)).asked).map((x) => x[0].name + '|' + x[1].name), []) : { n: SWAP.length }));
    t('7-2 對照：換上沒有上場時特性的寶可夢 ⇒ 不詢問、有換上', true, () => eq(SWAP.filter((x) => !/【雷】寶可夢互換/.test(x[1].effect)).filter((x) => { const r = swapRun(x, TARGET); return r.asked || r.s.players[0].active?.iid !== r.inn.iid; }).map((x) => x[0].name + '|' + x[1].name), []));
    t('7-3 勾帕路翁ex｜金屬之路：拉普拉斯ex｜水炮迴旋 換上後詢問，選「使用」會開選能量的視窗', false, () => {
      const inn = inst(card('勾帕路翁ex', '金屬之路'));
      let s = attack(game({ active: inst(card('拉普拉斯ex', '水炮迴旋'), { energyAttached: RICH() }), bench: [inn, tgt({ energyAttached: en('Metal*2') })] }, {}), '水炮迴旋');
      const r = drive(s, inn.iid); if (!r.asked) return r.order;
      s = pick(r.s, ['yes']);
      return eq([!!s.pendingSelection, s.pendingSelection?.actorIdx], [true, 0]);
    });
    t('7-4 沒有寫「若希望」的互換是必選（拉普拉斯ex、風妖精）', false, () => eq([['拉普拉斯ex', '水炮迴旋'], ['風妖精', '急速折返']].map(([c, a]) => attack(game({ active: inst(card(c, a), { energyAttached: RICH() }), bench: [tgt()] }, {}), a).pendingSelection?.minCount), [1, 1]));

    // 激流旋渦
    const vortex = (oppBench, swapIn = dragonite) => {
      const dai = inst(card('大劍鬼', '激流旋渦')), inn = inst(swapIn);
      let s = game({ active: tgt(), bench: [dai, inn], deck: en('Grass*3') }, { bench: [oppBench] });
      s = act(s, { type: 'USE_ABILITY', iid: dai.iid, abilityIndex: 0 });
      s = pick(s, [inn.iid]);
      const opp = s.pendingSelection?.actorIdx;
      s = pick(s, [oppBench.iid]);
      return { s, opp, inn };
    };
    for (const [n, nm, ab] of [['7-5', '振翼髮', '暗夜羽擊'], ['7-6', '鐵荊棘ex', '初始化']]) {
      t(`${n} 激流旋渦換上遠古巨蜓ex，對手再換上${nm} ⇒ 仍可使用，牌庫的【草】能量附得上`, false, () => {
        const r = vortex(inst(card(nm, ab)));
        if (r.s.pendingSelection?.effectKey !== ASK) return r.s.pendingSelection?.effectKey ?? null;
        let s = pick(r.s, ['yes']);
        const g = s.players[0].deck.filter((c) => c.cardId === EID.Grass).slice(0, 3).map((c) => c.iid);
        s = pick(s, g);
        return eq([r.opp, s.players[0].active.iid === r.inn.iid, s.players[0].active.energyAttached.length], [1, true, 3]);
      });
    }
    t('7-7 對照：對手換上普通寶可夢 ⇒ 詢問一次；不使用之後不再問', true, () => {
      const r = vortex(tgt()); if (r.s.pendingSelection?.effectKey !== ASK) return null;
      return eq(pick(r.s, ['no']).pendingSelection ?? null, null);
    });
    t('7-8 上場當下就被消除（對手戰鬥場是振翼髮）⇒ 對手換走之後也不能用', false, () => {
      const dai = inst(card('大劍鬼', '激流旋渦')), inn = inst(dragonite), ob = tgt();
      let s = game({ active: tgt(), bench: [dai, inn], deck: en('Grass*3') }, { active: inst(card('振翼髮', '暗夜羽擊')), bench: [ob] });
      s = act(s, { type: 'USE_ABILITY', iid: dai.iid, abilityIndex: 0 }); s = pick(s, [inn.iid]); s = pick(s, [ob.iid]);
      return eq(s.pendingSelection ?? null, null);
    });
  }

  // ══ 第 ④、12 題：「互換。然後，…」前半沒做 ⇒ 後半不做（同一份判準 E-20） ════════
  {
    const run = (c, a, me = {}, opp = {}, ax = {}) => attack(game({ active: inst(card(c, a), { energyAttached: RICH(), ...ax }), bench: [], ...me }, opp), a);
    for (const [c, a, d] of [['帕路奇亞', '蟲洞', 100], ['鐵包袱', '內部噴射', 60]]) {
      t(`12-1 ${c}｜${a}：自己沒有備戰 ⇒ 對手不換、照樣造成 ${d}`, false, () => { const s = run(c, a); return eq([s.pendingSelection ?? null, s.players[1].active.damage], [null, d]); });
      t(`12-2 對照 ${c}｜${a}：自己有備戰 ⇒ 先自己選、再對手選`, true, () => {
        const b = tgt(); let s = run(c, a, { bench: [b] }); const a1 = s.pendingSelection?.actorIdx; s = pick(s, [b.iid]);
        const a2 = s.pendingSelection?.actorIdx; const ob = s.players[1].bench[0].iid; s = pick(s, [ob]);
        return eq([a1, a2, s.players[0].active.iid === b.iid, s.players[1].active.iid === ob], [0, 1, true, true]);
      });
    }
    t('12-3 拖拖蚓｜潛入補給：自己沒有備戰 ⇒ 不附能', false, () => { const s = run('拖拖蚓', '潛入補給', { discard: en('Metal') }); return eq([s.pendingSelection ?? null, s.players[0].discard.length], [null, 1]); });
    t('12-4 大電海燕ex｜迴旋充能：自己沒有備戰 ⇒ 不附能', false, () => { const s = run('大電海燕ex', '迴旋充能', { hand: en('Lightning') }); return eq([s.pendingSelection ?? null, s.players[0].hand.length], [null, 1]); });
    t('12-5 對照：有備戰 ⇒ 附在換到備戰的本體', true, () => {
      const b = tgt(); let s = run('大電海燕ex', '迴旋充能', { bench: [b], hand: en('Lightning') }); s = pick(s, [b.iid]); s = pick(s, [s.players[0].hand[0].iid]);
      return eq([s.players[0].hand.length, s.players[0].bench[0].energyAttached.length], [0, 41]);
    });
    // 同一份判準的其他句型（稽核找到）
    t('12-6 長毛巨魔｜挑釁抓擊：對手沒有備戰 ⇒ 沒有新上場的寶可夢，不造成傷害', false, () => eq(run('長毛巨魔', '挑釁抓擊', { bench: [tgt()] }, { bench: [] }).players[1].active.damage, 0));
    t('12-7 對照：對手有備戰 ⇒ 新上場的受 160', true, () => { let s = run('長毛巨魔', '挑釁抓擊', { bench: [tgt()] }); s = pick(s, [s.players[1].bench[0].iid]); return eq([s.players[1].active.damage, s.players[1].bench[0].damage], [160, 0]); });
    t('12-8 鑰圈兒｜插入抽出、熱帶龍｜果實豐收：沒有手牌 ⇒ 不抽牌', false, () => eq([run('鑰圈兒', '插入抽出').players[0].hand.length, run('熱帶龍', '果實豐收').players[0].hand.length], [0, 0]));
    t('12-9 卡比獸｜吃飽先：手牌沒有能量卡 ⇒ 不恢復', false, () => eq(run('卡比獸', '吃飽先', {}, {}, { damage: 80 }).players[0].active.damage, 80));
    t('12-10 火箭隊的多邊獸｜駭客攻擊：自己沒有手牌 ⇒ 對手不丟', false, () => { const s = run('火箭隊的多邊獸', '駭客攻擊', {}, { hand: [inst(PLAIN)] }); return eq([s.pendingSelection ?? null, s.players[1].hand.length], [null, 1]); });
    // 掃描：招式卡面有「然後」的都要列管 —— 有新卡會紅，確認過「前半做不到 ⇒ 後半不執行」再加進來
    const THEN = '來悲粗茶ex|熬返、加熱洛托姆ex|再次加熱、勇士雄鷹|拖出、卡比獸|吃飽先、古玉魚|大地熔化、大嘴娃|誘導敲詐、大電海燕ex|迴旋充能、巨翅飛魚|掀起波浪、帕路奇亞|蟲洞、幾何雪花|拖出、戰舞郎|旋轉抽出、拖拖蚓|潛入補給、比克提尼|啪噠啪噠、浮潛鼬ex|衝勁螺旋、滑滑小子|挑毛病、火爆猴|拖出、火箭隊的多邊獸|駭客攻擊、烏賊王|勾結觸手、熱帶龍|果實豐收、狡猾天狗|驅趕龍捲風、白蓬蓬|微風之禮、莫魯貝可ex|轉輪抽出、葉伊布|嫩葉之恩、蓋歐卡|逆流、裹蜜蟲|蜜糖捕捉器、象牙豬|摧毀、賽富豪|歡慶、赤面龍|拖出、超級摔角鷹人ex|筋斗強襲、迷唇姐|邀請之吻、鐵包袱|內部噴射、鑰圈兒|插入抽出、長毛巨魔|挑釁抓擊、魔牆人偶|模仿'.split('、').sort();
    t('12-11 掃描：卡面有「然後」的招式都稽核過', true, () => eq([...new Set(HIJ.flatMap((c) => (c.attacks ?? []).filter((a) => /然後，/.test(a.effect ?? '')).map((a) => c.name + '|' + a.name)))].sort(), THEN));
  }
  // ══ 第 10 題：借用紅蓮引爆，身上沒有【火】能量 ═══════════════════════════════
  {
    const kick = card('紅蓮鎧騎', '紅蓮引爆');
    const borrow = (c, a, energy, from) => {
      const v = inst(from), b = tgt();
      let s = game({ active: inst(card(c, a), { energyAttached: energy }), bench: [tgt()] }, { active: v, bench: [b] });
      s = attack(s, a, false, { copyAttackChoice: { pokeIid: v.iid, attackIndex: from.attacks.findIndex((x) => x.name === '紅蓮引爆' || x.name === '雷電落') } });
      if (s.pendingSelection) s = pick(s, [b.iid]);
      return s.players[1].bench.find((x) => x.iid === b.iid)?.damage ?? 'KO';
    };
    t('10-1 索羅亞克｜欺詐、皮可西｜揮指、狐大盜｜技能大盜：沒有【火】能量 ⇒ 照樣造成 180', false, () => eq(
      [borrow('索羅亞克', '欺詐', en('Darkness*3'), kick), borrow('皮可西', '揮指', en('Psychic*3'), kick), borrow('狐大盜', '技能大盜', en('Darkness*3'), kick)], [180, 180, 180]));
    t('10-2 對照：有【火】能量 ⇒ 丟掉、180', true, () => eq(borrow('索羅亞克', '欺詐', en('Darkness*3', 'Fire'), kick), 180));
    t('10-3 對照：同型的 皮卡丘｜雷電落 沒有【雷】能量也照樣 90', true, () => eq(borrow('索羅亞克', '欺詐', en('Darkness*3'), card('皮卡丘', '雷電落')), 90));
    t('10-4 掃描：卡面有「全部丟棄」、沒寫「失敗」的招式，借用時都不會被判失敗', false, () => {
      const list = [...new Map(HIJ.flatMap((c) => (c.attacks ?? []).filter((a) => /身上附加的.{0,6}能量卡?全部(丟棄|放回)/.test(a.effect ?? '') && !/失敗/.test(a.effect)).map((a) => [c.name + '|' + a.name, [c, a]]))).values()];
      const badList = list.filter(([c, a]) => {
        const v = inst(c); const s0 = game({ active: inst(card('索羅亞克', '欺詐'), { energyAttached: en('Darkness*3') }), bench: [tgt()] }, { active: v });
        return /招式失敗/.test(logs(attack(s0, '欺詐', false, { copyAttackChoice: { pokeIid: v.iid, attackIndex: c.attacks.indexOf(a) } })));
      });
      return list.length >= 30 ? eq(badList.map(([c, a]) => c.name + '|' + a.name), []) : { n: list.length };
    });
  }

  // ══ 第 11 題：招式「選擇最多 N 張」可以選 0 ══════════════════════════════════
  {
    // 掃描：從自己的棄牌區／手牌「選擇最多…」「將最多…」的招式（寫「任意選擇」的除外）
    const LIST = [...new Map(HIJ.flatMap((c) => (c.attacks ?? []).filter((a) => {
      const e = (a.effect ?? '').replace(/[\s\u200b-\u200d]/g, '');
      return /從自己的(棄牌區|手牌)(選擇|將)?[^。]*最多/.test(e) && !/任意選擇/.test(e);
    }).map((a) => [c.name + '|' + a.name, [c, a]]))).values()];
    const setup = ([c, a], heads = true) => {
      const s = game({ active: inst(c, { energyAttached: RICH() }), bench: [tgt(), inst(card('皮卡丘'))], hand: en('Lightning*2', 'Metal*2', 'Psychic*2', 'Fire*2'),
        discard: [...en('Lightning*3', 'Metal*3', 'Water*3', 'Fighting*3'), inst(card('夜巡靈')), inst(card('暴飛龍ex')), inst(card('刺龍王ex')), inst(PLAIN), inst(PLAIN)] }, { active: tgt({ energyAttached: en('Fire*3') }) });
      return attack(s, a.name, heads);
    };
    /** 找到「選擇最多」那個視窗（前面的互換先選掉） */
    const upToPicker = (x) => { let s = setup(x); if (s.pendingSelection?.type === 'bench-choose') s = pick(s, [s.players[0].bench[0].iid]); return s; };
    const skipOk = (p) => M.selectionAllowsSkip({ type: p.type, actorIdx: p.actorIdx, sourcePlayerIdx: p.sourcePlayerIdx, effectKey: p.effectKey, minCount: p.minCount, allowSkipZero: p.params?.allowSkipZero === true });
    t(`11-1 掃描：${LIST.length} 個「最多 N 張」招式都可以選 0（視窗有【不選】，或出招前的視窗下限 0）`, false, () => {
      if (LIST.length < 24) return { n: LIST.length };
      return eq(LIST.filter((x) => {
        const spec = M.ATTACK_PRE_DISCARD_CHOICE.get(x[0].name + '|' + x[1].name);
        if (spec && /hand/.test(spec.scope)) return spec.min !== 0;
        const p = upToPicker(x).pendingSelection; return !p || !skipOk(p);
      }).map((x) => x[0].name + '|' + x[1].name), []);
    });
    t('11-2 選 0 張：視窗關閉、棄牌區與手牌的張數不變', true, () => eq(LIST.filter((x) => !M.ATTACK_PRE_DISCARD_CHOICE.get(x[0].name + '|' + x[1].name)).filter((x) => {
      const s = upToPicker(x); if (!s.pendingSelection) return false;
      const n = [s.players[0].discard.length, s.players[0].hand.length], r = act(s, { type: 'RESOLVE_SELECTION', selectedIids: [], senderIdx: 0, pendingToken: s.pendingSelection.token });
      return s.pendingSelection.minCount === 0 && (r.pendingSelection?.token === s.pendingSelection.token || r.players[0].discard.length !== n[0] || r.players[0].hand.length !== n[1]);
    }).map((x) => x[0].name + '|' + x[1].name), []));
    t('11-3 雷吉洛克ex｜雷吉充能：由玩家選張數與哪幾張', false, () => {
      let s = setup([card('雷吉洛克ex', '雷吉充能'), { name: '雷吉充能', effect: '' }]); const p = s.pendingSelection; if (!p) return null;
      const one = p.params.validIids[1]; const e0 = s.players[0].active.energyAttached.length; s = pick(s, [one]);
      return eq([p.minCount, p.maxCount, s.players[0].active.energyAttached.length - e0, s.players[0].active.energyAttached.at(-1).iid === one], [0, 2, 1, true]);
    });
    const tri = (ids) => {
      const h = en('Lightning', 'Metal', 'Fire', 'Water');
      let s = game({ active: inst(card('三海地鼠ex', '三色炮'), { energyAttached: RICH() }), bench: [tgt()], hand: h }, {});
      s = attack(s, '三色炮', false, ids ? { discardedEnergyIids: ids.map((i) => h[i].iid) } : {});
      const had = !!s.pendingSelection; if (had) s = pick(s, [s.players[1].active.iid]);
      return [had, s.players[1].active.damage, h.filter((x) => s.players[0].hand.some((y) => y.iid === x.iid)).map((x) => h.indexOf(x))];
    };
    t('11-4 三海地鼠ex｜三色炮：選第 2、4 張 ⇒ 丟那兩張、造成 120；選 0 ⇒ 不丟、不造成傷害', false, () => eq([tri([1, 3]), tri([])], [[true, 120, [0, 2]], [false, 0, [0, 1, 2, 3]]]));
    const sweep = (picks) => {
      let s = game({ active: inst(card('泡沫栗鼠', '掃除'), { energyAttached: RICH() }), bench: [tgt()] }, { active: { ...tgt(), toolAttached: inst(card('幸運頭盔')) } });
      s = attack(s, '掃除'); const asked = !!s.pendingSelection;
      for (const f of picks) { if (!s.pendingSelection) break; s = pick(s, [f(s.pendingSelection.params.options)]); }
      return [asked, !!s.pendingSelection, !!s.players[1].active.toolAttached];
    };
    t('11-8 泡沫栗鼠｜掃除：對手只有 1 張道具也可以選不丟（獨立審查補的漏卡）', false, () => eq(sweep([(o) => o.find((x) => x.id === 'end')?.id ?? o[0].id]), [true, false, true]));
    t('11-9 對照：掃除選那張道具 ⇒ 丟掉', true, () => eq(sweep([(o) => o[0].id]), [true, false, false]));
    t('11-5 對照：三色炮沒帶答覆（AI／借招）⇒ 丟 3 張、180', true, () => eq(tri(null), [true, 180, [3]]));
    t('11-6 對照：「選擇 1 張」（斯魔茶｜上茶）仍是必選', true, () => {
      const c = HIJ.find((x) => (x.attacks ?? []).some((a) => a.name === '上茶')); if (!c) return true;
      const s = attack(game({ active: inst(c, { energyAttached: RICH() }), bench: [tgt()], discard: en('Grass*2') }, {}), '上茶');
      return eq(s.pendingSelection?.minCount, 1);
    });
    t('11-7 對照：訓練家卡（能量回收）仍是至少 1 張', true, () => {
      const h = inst(card('能量回收')); let s = game({ hand: [h], discard: en('Lightning*3') }, {});
      s = act(s, { type: 'PLAY_TRAINER', iid: h.iid }); const p = s.pendingSelection; return p ? eq(skipOk(p), false) : null;
    });
  }

  // ══ 第 13 題：三合一磁怪｜過度放電 ═══════════════════════════════════════════
  {
    const run = (bench, discard, target) => {
      const z = inst(card('三合一磁怪', '過度放電'));
      let s = game({ active: tgt(), bench: [z, ...bench], discard: en(...discard) }, {}); const d = s.players[0].discard.map((c) => c.iid);
      const usable = M.getUsableAbilities(s, pool).some((a) => (a.iid ?? a.inst?.iid) === z.iid || JSON.stringify(a).includes(z.iid));
      s = act(s, { type: 'USE_ABILITY', iid: z.iid, abilityIndex: 0 });
      let zAlive = true;
      for (let i = 0; i < 6 && s.pendingSelection; i++) {
        zAlive = zAlive && s.players[0].bench.some((b) => b.iid === z.iid);
        const p = s.pendingSelection; s = pick(s, p.type === 'discard-search' ? d.slice(0, p.maxCount) : Array(p.maxCount).fill((target ?? z).iid));
      }
      return { s, z, usable, zAlive, gone: !s.players[0].bench.some((b) => b.iid === z.iid) };
    };
    t('13-1 場上唯一的【雷】是磁怪、旁邊有變隱龍 ⇒ 可以附給變隱龍，磁怪最後才昏厥，對手拿 1 張', false, () => {
      const k = inst(card('變隱龍', '同步之軀')); const r = run([k], ['Lightning*3'], k);
      return eq([r.zAlive, r.gone, r.s.players[0].bench.find((b) => b.iid === k.iid).energyAttached.length, r.s.players[1].prizes.length], [true, true, 3, 5]);
    });
    t('13-2 混合屬性（分兩波）也是全部附完才昏厥', false, () => {
      const k = inst(card('變隱龍', '同步之軀')); const r = run([k], ['Lightning', 'Grass*2'], k);
      return eq([r.zAlive, r.gone, r.s.players[0].bench.find((b) => b.iid === k.iid).energyAttached.length], [true, true, 3]);
    });
    t('13-3 可以附給磁怪自己（Q[828]）⇒ 跟著進棄牌區', true, () => { const r = run([], ['Lightning*2']); return eq([r.gone, r.s.players[0].discard.length, r.s.players[1].prizes.length], [true, 3, 5]); });
    t('13-4 對照：棄牌區沒有基本能量 ⇒ 不能使用', true, () => { const r = run([inst(card('變隱龍', '同步之軀'))], []); return eq([r.usable, r.gone], [false, false]); });
    t('13-5 對照：有別的【雷】寶可夢', true, () => { const k = inst(card('皮卡丘')); const r = run([k], ['Lightning*2'], k); return eq([r.gone, r.s.players[0].bench.find((b) => b.iid === k.iid).energyAttached.length], [true, 2]); });
    t('13-6 AI 不會附給快要昏厥的磁怪', false, () => {
      const z = inst(card('三合一磁怪', '過度放電')), k = inst(card('變隱龍', '同步之軀'));
      let s = act(game({ active: tgt(), bench: [z, k], discard: en('Lightning*3') }, {}), { type: 'USE_ABILITY', iid: z.iid, abilityIndex: 0 });
      for (let i = 0; i < 6 && s.pendingSelection; i++) s = act(s, M.getAIAction(s, pool, 0));
      return eq(s.players[0].bench.find((b) => b.iid === k.iid).energyAttached.length, 3);
    });
  }

  // ══ 第 18 題：花切舞同型——手牌夠也可以選擇不丟 ═══════════════════════════════
  {
    const COST = [['蘭螳花', '花切舞', 'Grass', 2, 130], ['蒼炎刃鬼', '煉獄斬', 'Fire', 4, 220], ['狙射樹梟', '強力射擊', 'Grass', 1, 170], ['蜜集大蛇', '大蛇吐息', 'Grass', 6, 'KO']];
    const run = ([c, a, e, , ], n, x) => {
      const s = attack(game({ active: inst(card(c, a), { energyAttached: RICH() }), bench: [tgt()], hand: en(e + '*' + n) }, {}), a, false, x);
      return [s.players[0].hand.filter((h) => h.cardId === EID[e]).length, s.players[1].active?.damage ?? 'KO', s.turnPhase];
    };
    t('18-0 掃描：「從自己的手牌…丟棄。若無法丟棄…則這個招式失敗」的招式都登記了', true, () => eq([...new Set(HIJ.flatMap((c) => (c.attacks ?? []).filter((a) => /從自己的手牌.*丟棄.*若無法丟棄.*失敗/.test((a.effect ?? '').replace(/\s/g, ''))).map((a) => c.name + '|' + a.name)))].sort(), COST.map((k) => k[0] + '|' + k[1]).sort()));
    t('18-1 手牌夠、選「不丟」⇒ 招式失敗、手牌不變', false, () => eq(COST.map((k) => run(k, k[3], { discardedEnergyIids: [] })), COST.map((k) => [k[3], 0, 'end'])));
    t('18-2 對照：選「丟棄」⇒ 剛好丟 N 張、照常', true, () => eq(COST.map((k) => run(k, k[3] + 1, { discardedEnergyIids: ['__yes__'] })), COST.map((k) => [1, k[4], 'end'])));
    t('18-3 對照：沒帶答覆（AI／借招）⇒ 丟棄', true, () => eq(COST.map((k) => run(k, k[3], {})), COST.map((k) => [0, k[4], 'end'])));
    t('18-4 對照：手牌不夠 ⇒ 失敗、不能只丟一部分', true, () => eq(COST.map((k) => run(k, k[3] - 1, { discardedEnergyIids: ['__yes__'] })), COST.map((k) => [k[3] - 1, 0, 'end'])));
    t('18-5 手牌夠才問（二選一視窗），不夠不問', false, () => eq(COST.map((k) => { const ask = (n) => M.preAttackChoiceSpec(k[0] + '|' + k[1], game({ hand: en(k[2] + '*' + n) }, {}), 0, pool)?.scope ?? null; return [ask(k[3]), ask(k[3] - 1)]; }), COST.map(() => ['binary-yes-no', null])));
    t('18-6 畫面出招前的三處都經 preAttackChoiceSpec', false, () => { if (!M.preAttackChoiceSpec) return false; const pg = readFileSync(join(ROOT, 'src/routes/game/+page.svelte'), 'utf8'); return eq([(pg.match(/preAttackChoiceSpec\(/g) ?? []).length, /ATTACK_PRE_DISCARD_CHOICE\.get\(/.test(pg)], [3, false]); });
  }

  // ══ 第 19 題：備戰滿 5 隻時，「放置於備戰區」的招式可以宣告，但不看牌庫、不放置 ═══
  {
    const PLACE = [...new Map(HIJ.flatMap((c) => (c.attacks ?? []).filter((a) => /放置於備戰區/.test(a.effect ?? '')).map((a) => [c.name + '|' + a.name, [c, a]]))).values()];
    const run = ([c, a], n = 5) => {
      const s0 = game({ active: inst(c, { energyAttached: RICH() }), bench: Array.from({ length: n }, () => tgt()), discard: [inst(PLAIN), inst(c)], deck: Array.from({ length: 12 }, () => inst(PLAIN)) }, {});
      return [s0, attack(s0, a.name, true)];
    };
    t(`19-1 掃描：${PLACE.length} 招備戰滿時都可以宣告，不開視窗、牌庫沒有被看或重洗、不放置`, false, () => (PLACE.length >= 44 ? eq(PLACE.filter((x) => {
      const [a, b] = run(x); const ids = (s) => s.players[0].deck.map((c) => c.iid).join();
      return !(b.turnPhase === 'end' && !b.pendingSelection && ids(a) === ids(b) && b.players[0].bench.length === 5);
    }).map((x) => x[0].name + '|' + x[1].name), []) : { n: PLACE.length }));
    t('19-2 按鈕亮著（getAvailableAttacks 含這一招）', false, () => { const [s] = run([card('毒電嬰', '呼朋引伴'), { name: '呼朋引伴' }]); return eq(M.getAvailableAttacks(s, pool).includes(atkIdx(s, '呼朋引伴')), true); });
    t('19-3 對照：備戰有空位 ⇒ 照常開牌庫', true, () => eq(run([card('毒電嬰', '呼朋引伴'), { name: '呼朋引伴' }], 4)[1].pendingSelection?.type, 'deck-search'));
    t('19-4 對照：借來的放置招式（欺詐借呼朋引伴）備戰滿也不看牌庫', true, () => {
      const v = inst(card('毒電嬰', '呼朋引伴')); const s0 = game({ active: inst(card('索羅亞克', '欺詐'), { energyAttached: RICH() }), bench: Array.from({ length: 5 }, () => tgt()) }, { active: v });
      const s = attack(s0, '欺詐', false, { copyAttackChoice: { pokeIid: v.iid, attackIndex: 0 } }); return eq([s.pendingSelection ?? null, s.players[0].bench.length], [null, 5]);
    });
    t('19-5 AI 把它當沒效果，不會浪費招式', true, () => {
      const [s] = run([card('毒電嬰', '呼朋引伴'), { name: '呼朋引伴' }]); const i = atkIdx(s, '呼朋引伴');
      return eq([M.isPointlessAttack(M.evaluateAttack(s, 0, i, pool)), (() => { const x = M.getAIAction(s, pool, 0); return x?.type === 'ATTACK' && x.attackIndex === i; })()], [true, false]);
    });
    t('19-6 對照：訓練家（好友寶芬）備戰滿仍不能使用', true, () => { const h = inst(card('好友寶芬')); const s = game({ hand: [h], bench: Array.from({ length: 5 }, () => tgt()) }, {}); return eq(act(s, { type: 'PLAY_TRAINER', iid: h.iid }).players[0].hand.length, 1); });
  }
  return { out, base, info };
}

// ── 建置：HEAD、BASE、突變 ─────────────────────────────────────────────────────
const TMP = mkdtempSync(join(tmpdir(), 'v6771b-'));
async function load(srcRoot, tag, mutate) {
  const entry = join(TMP, tag + '.ts'), shim = join(TMP, 'shim.js'), outfile = join(TMP, tag + '.mjs');
  writeFileSync(shim, 'export const base="";export const assets="";');
  const g = join(srcRoot, 'src/lib/game').replace(/\\/g, '/');
  writeFileSync(entry, `export * from "${g}/engine";\nexport * from "${g}/effects";\nexport { ATTACK_PRE_DISCARD_CHOICE } from "${g}/effects/_shared";\nexport { estimateAttackDamage } from "${g}/damage-estimate";\nexport { selectionAllowsSkip } from "${g}/selection-ui";\nexport { evaluateAttack, isPointlessAttack } from "${g}/ai-eval";\nexport { getAIAction } from "${g}/ai";\nexport * as SH from "${g}/effects/_shared";\n`);
  const plugins = mutate ? [{ name: 'mut', setup(b) {
    b.onLoad({ filter: /src[\\/]lib[\\/]game[\\/].*\.ts$/ }, (a) => {
      const src = readFileSync(a.path, 'utf8'); if (!a.path.replace(/\\/g, '/').endsWith(mutate.file)) return undefined;
      const norm = src.replace(/\r\n/g, '\n');
      if (norm.split(mutate.from).length !== 2) throw new Error('突變錨點命中 ' + (norm.split(mutate.from).length - 1) + ' 次：' + mutate.from.slice(0, 60));
      return { contents: norm.replace(mutate.from, () => mutate.to), loader: 'ts' };
    });
  } }] : [];
  await build({ entryPoints: [entry], outfile, bundle: true, format: 'esm', platform: 'node', target: 'node20', logLevel: 'silent', plugins,
    alias: { $lib: join(srcRoot, 'src/lib'), '$app/paths': shim }, nodePaths: [join(ROOT, 'node_modules')] });
  return import(pathToFileURL(outfile).href);
}

try {
  console.log('【HEAD】');
  const head = suite(await load(ROOT, 'head'));
  for (const [n, v] of head.out) ok(n, v, head.info.get(n));

  console.log('【BASE】舊版：該紅的紅、對照組綠');
  if (!hasBaseCommit(ROOT, BASE_SHA)) shallowSkip('v6.771 B 組 HEAD-FAIL', BASE_SHA);
  else {
    const b = join(TMP, 'base'); (await import('node:fs')).mkdirSync(b);
    extractBaseArchive(ROOT, BASE_SHA, ['src/lib'], b); linkBaseModules(ROOT, b);
    const old = suite(await load(b, 'base'));
    for (const [n, want] of old.base) if (old.out.get(n) !== want) ok('BASE ' + n + ' 應為 ' + (want ? '綠' : '紅'), false, old.info.get(n));
    const red = [...old.base].filter(([n, w]) => !w && !old.out.get(n)).length;
    ok(`BASE：${red} 條修正項目在舊版是紅的`, red === [...old.base.values()].filter((w) => !w).length && red > 0);
  }

  console.log('【突變】');
  const MUT = [
    { n: '自己側不問擲幣免傷', file: 'game/effects.ts', from: 'if (avoid.avoided) continue;', to: '', red: '5-2 ' },
    { n: '自己側不看太晶', file: 'game/effects.ts', from: "teraNames.push(card.name); continue; }", to: '}', red: '5-1 ' },
    { n: '「對手的」減傷照套', file: 'game/effects.ts', from: 'if (_ownAttack) return { amount: dmg, logs, toolToDiscard };', to: '', red: '5-8 ' },
    { n: '自己側不問防止昏厥', file: 'game/effects.ts', from: 'if (pk.prevented) continue;', to: '', red: '9-1 ' },
    { n: '自傷不算弱點', file: 'game/effects.ts', from: 'applyWeakRes(state, aIdx, att, pool.get(att.cardId), printed, pool, terms, aIdx)', to: 'printed', red: '17-1 ' },
    { n: '換上場後不詢問', file: 'effects/cards/items_misc.ts', from: "promptPromoteAfterThen(_swapped, idx, pool) : tryPromptPromoteActive(_swapped, idx, pool)", to: '_swapped : _swapped', red: '7-1 ' },
    { n: '激流旋渦換上場時沒有判斷', file: 'cards/v2995_g4_wave1.ts', from: 'st = updatePlayer(st, idx, pl => ({ ...pl, active: newActive, bench: newBench }));\n\n  // 接著由對手', to: 'st = updatePlayer(st, idx, pl => ({ ...pl, active: { ...newActive, promoteAbilityAsked: true }, bench: newBench }));\n\n  // 接著由對手', red: '7-5 ' },
    { n: '沒有備戰也做「然後」', file: 'game/effects.ts', from: "if (!canSelfSwap(state, aIdx)) return thenNotExecuted(state, aIdx, label, '備戰區沒有寶可夢，無法互換');", to: '', red: '12-3 ' },
    { n: '紅蓮引爆沒有火能量又判失敗', file: 'game/effects.ts', from: "身上沒有【火】能量可以丟棄', aIdx), damage: 0 };", to: "身上沒有【火】能量可以丟棄，招式失敗', aIdx), damage: 0 };", red: '10-4 ' },
    { n: '從棄牌區放備戰拿掉【不選】', file: 'game/effects.ts', from: 'targetName: targetDesc, label, allowSkipZero: true }', to: 'targetName: targetDesc, label }', red: '11-1 ' },
    { n: '過度放電附完不昏厥', file: 'cards/v158_energy_chain.ts', from: 'return finishSelfKoAfter(s, aIdx, params, pool);   // ⭐v6.771 過度放電：附完才昏厥', to: 'return s;', red: '13-1 ' },
    { n: '花切舞不理會「不丟」', file: 'game/effects.ts', from: 'if (action?.discardedEnergyIids !== undefined && action.discardedEnergyIids.length === 0) {\n      return { state: addLog(state, `${label}：選擇不丟棄', to: 'if (false) {\n      return { state: addLog(state, `${label}：選擇不丟棄', red: '18-1 ' },
    { n: '備戰滿照樣執行放置招式', file: 'effects/_shared.ts', from: 'if (!fn || !BENCH_FILL_ATTACK_NAMES.has(name)) return fn;', to: 'return fn;', red: '19-1 ' },
  ];
  for (const m of MUT) {
    const r = suite(await load(ROOT, 'mut' + MUT.indexOf(m), m));
    const hit = [...r.out].filter(([n]) => n.startsWith(m.red));
    ok(`突變「${m.n}」⇒ ${m.red.trim()} 翻紅`, hit.length === 1 && hit[0][1] === false);
  }
} finally {
  rmSync(TMP, { recursive: true, force: true });
}
console.log(`\n通過 ${pass}、失敗 ${fail}`);
process.exit(fail ? 1 : 0);
