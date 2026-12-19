#!/usr/bin/env node
// ⭐ AI 練習場：改版前後同種子配對比較（只讀兩份結果檔，不跑對局）
//
// 用法：
//   單一對局：node scripts/sim/sim-compare.mjs --before out/before/summary.json --after out/after/summary.json
//   評估電池：node scripts/sim/sim-compare.mjs --before out/battery-before --after out/battery-after
//             （資料夾底下每個子資料夾一個對局、各有 summary.json；依子資料夾名稱配對）
//
// 判定（站長與小秘書議定的門檻，2026-12-19）：
//   ・總勝率退步超過 2 個百分點 ⇒ 擋下
//   ・任一對局退步超過 8 個百分點 ⇒ 不通過（即使總勝率上升）
//   ・宣稱「變強」要總勝率提升 3 個百分點以上
//   ・每個對局至少 500 場（--games）才算數（少於這個數最多給 🟡，結論標「樣本不足」）；沒分出勝負的場次另有閘，不扣這個數
//   ・改後沒分出勝負的場次比改前多 ⇒ 擋下（不可以讓「本來會輸的局變成卡住／錯誤」被當成勝率上升）
//   ・題目必須相同：牌組、種子、場數、先攻方式、步數上限、對手 AI（解析後的 commit）、引擎與卡表指紋；對手 AI 不可以是 same
// 配對檢定：同一個種子、同一個先攻方的兩場（改前一場、改後一場）是一對。
//   b＝改前贏改後輸、c＝改前輸改後贏；z＝(c−b)/√(b+c)（McNemar 常態近似）。|z|≥1.96 ⇒ 差異不太可能只是運氣。
//   ⚠ 這只排除「洗牌運氣」；AI 試打本身也吃種子，所以同種子同程式一定一樣，不同程式的差異才會出現在 b、c。
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

const argv = process.argv.slice(2);
const arg = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const die = (m) => { console.error('❌ ' + m); process.exit(1); };
const B = arg('--before'), A = arg('--after');
if (!B || !A) die('要給 --before 與 --after（summary.json 檔或電池資料夾）');

const MIN_GAMES = 500, BLOCK_TOTAL = -0.02, BLOCK_ONE = -0.08, CLAIM = 0.03;
const pct = (x, d = 1) => (x == null || !Number.isFinite(x) ? '—' : (x * 100).toFixed(d) + '%');
const pp = (x) => (x == null || !Number.isFinite(x) ? '—' : (x >= 0 ? '+' : '') + (x * 100).toFixed(1) + 'pp');

function load(p) {
  const f = statSync(p).isDirectory() ? join(p, 'summary.json') : p;
  if (!existsSync(f)) die('找不到 ' + f);
  return JSON.parse(readFileSync(f, 'utf8'));
}
/** 兩份結果必須是「同一組題目」：同牌組、同種子、同場數、同先攻方式、同 B 側 AI；否則比較沒有意義。 */
function sameTest(x, y, label) {
  const m1 = x.meta, m2 = y.meta;
  const probs = [];
  for (const k of ['games', 'seed', 'firstMode', 'maxSteps', 'tool', 'toolSig', 'noPlaybook']) if (m1[k] !== m2[k]) probs.push(`${k} 不同（${m1[k]} vs ${m2[k]}）`);
  for (const s of ['A', 'B']) {
    if (m1.decks[s].source !== m2.decks[s].source) probs.push(`${s} 牌組不同（${m1.decks[s].source} vs ${m2.decks[s].source}）`);
    else if (m1.decks[s].entriesHash !== m2.decks[s].entriesHash) probs.push(`${s} 牌組內容被改過（${m1.decks[s].source}：${m1.decks[s].entriesHash} vs ${m2.decks[s].entriesHash}）`);
  }
  if (!m1.oppAiSha || m1.oppAiSha === 'same' || !m2.oppAiSha || m2.oppAiSha === 'same')
    probs.push('對手 AI 沒有釘版（--opp-ai same）：雙方都用改過的 AI，比不出 A 側的改動。請用 --opp-ai <commit> 重跑');
  else if (m1.oppAiSha !== m2.oppAiSha) probs.push(`B 側 AI 不同（${m1.oppAi} vs ${m2.oppAi}）——對手 AI 要釘同一版才比得出 A 側的改動`);
  if (m1.engineSig !== m2.engineSig) probs.push(`引擎或卡表不同（指紋 ${m1.engineSig} vs ${m2.engineSig}）——中間 git pull 過或改了 AI 以外的檔案，勝率差不能算在 AI 頭上`);
  if (probs.length) die(`${label}：兩份結果不是同一組題目：\n  ` + probs.join('\n  '));
  if (m1.aiSigA === m2.aiSigA) console.log(`  ⚠ ${label}：改前改後的 A 側 AI 指紋相同（${m1.aiSigA}），兩邊其實是同一份 AI`);
}
function paired(x, y) {
  let b = 0, c = 0, wb = 0, wa = 0, n = 0, undec = 0, undecBefore = 0, undecAfter = 0;
  const newlyUndecided = [];
  for (let i = 0; i < x.games.length; i++) {
    const g1 = x.games[i], g2 = y.games[i];
    if (g1.seed !== g2.seed || g1.first !== g2.first) die('逐場的種子／先攻對不上（結果檔被改過？）');
    if (!g1.winner) undecBefore++;
    if (!g2.winner) undecAfter++;
    if (g1.winner && !g2.winner) newlyUndecided.push(`種子 ${g2.seed}（${g2.first} 先攻）：${g2.outcome}${g2.error ? '：' + g2.error : ''}`);
    if (!g1.winner || !g2.winner) { undec++; continue; }   // 任一邊沒分出勝負 ⇒ 這一對不計入勝率（另外由下面的閘把關）
    n++;
    const w1 = g1.winner === 'A', w2 = g2.winner === 'A';
    wb += w1; wa += w2;
    if (w1 && !w2) b++; else if (!w1 && w2) c++;
  }
  const z = b + c ? (c - b) / Math.sqrt(b + c) : 0;
  return { n, undec, undecBefore, undecAfter, newlyUndecided, before: n ? wb / n : null, after: n ? wa / n : null, delta: n ? (wa - wb) / n : null, b, c, z };
}

const isBattery = statSync(B).isDirectory() && !existsSync(join(B, 'summary.json'));
const pairs = [];
if (isBattery) {
  const names = readdirSync(B).filter((d) => existsSync(join(B, d, 'summary.json'))).sort();
  if (!names.length) die(B + ' 底下沒有任何子資料夾含 summary.json');
  for (const d of names) {
    if (!existsSync(join(A, d, 'summary.json'))) die(`改後少了對局「${d}」`);
    pairs.push([d, load(join(B, d)), load(join(A, d))]);
  }
  const extra = readdirSync(A).filter((d) => existsSync(join(A, d, 'summary.json')) && !names.includes(d));
  if (extra.length) die('改後多了改前沒有的對局：' + extra.join('、'));
} else pairs.push(['（單一對局）', load(B), load(A)]);

console.log(`改前：commit ${pairs[0][1].meta.commit?.slice(0, 8)}${pairs[0][1].meta.dirty ? '＋未提交改動' : ''}、A 側 AI 指紋 ${pairs[0][1].meta.aiSigA}`);
console.log(`改後：commit ${pairs[0][2].meta.commit?.slice(0, 8)}${pairs[0][2].meta.dirty ? '＋未提交改動' : ''}、A 側 AI 指紋 ${pairs[0][2].meta.aiSigA}`);
let tn = 0, tb = 0, ta = 0, worst = null, small = false;
const verdicts = [];
for (const [name, x, y] of pairs) {
  sameTest(x, y, name);
  const r = paired(x, y);
  if (r.n === 0) die(`${name}：改前改後沒有任何一對都分出勝負（工具或牌組出問題了？），無法比較`);
  tn += r.n; tb += r.before * r.n; ta += r.after * r.n;
  if (x.games.length < MIN_GAMES) small = true;   // 口徑：這個對局跑了幾場（--games）；沒分出的另有閘
  if (!worst || r.delta < worst.delta) worst = { name, delta: r.delta };
  console.log(`  ${name}｜${x.meta.decks.A.name} vs ${x.meta.decks.B.name}｜${r.n} 對${r.undec ? `（${r.undec} 對有一邊沒分出，不計）` : ''}`
    + `｜改前 ${pct(r.before)} → 改後 ${pct(r.after)}（${pp(r.delta)}）｜翻盤：贏變輸 ${r.b}、輸變贏 ${r.c}、z=${r.z.toFixed(2)}${x.games.length < MIN_GAMES ? '｜⚠ 少於 500 場' : ''}`);
  if (r.delta < BLOCK_ONE) verdicts.push(`🔴 不通過：${name} 退步 ${pp(r.delta)}（超過 8 個百分點）`);
  if (r.undecAfter > r.undecBefore) {
    verdicts.push(`🔴 擋下：${name} 改後沒分出勝負的場次變多（${r.undecBefore} → ${r.undecAfter}）`);
    for (const t of r.newlyUndecided.slice(0, 10)) console.log(`      改後變成沒分出：${t}`);
  }
}
const totalDelta = tn ? (ta - tb) / tn : null;
console.log(`\n總計：改前 ${pct(tb / tn)} → 改後 ${pct(ta / tn)}（${pp(totalDelta)}），最差對局 ${worst.name}（${pp(worst.delta)}）`);
if (totalDelta < BLOCK_TOTAL) verdicts.push(`🔴 擋下：總勝率退步 ${pp(totalDelta)}（超過 2 個百分點）`);
if (!verdicts.length) {
  if (totalDelta >= CLAIM && !small) verdicts.push(`🟢 可以宣稱變強：總勝率 ${pp(totalDelta)}（≥ 3 個百分點），且沒有對局退步超過 8 個百分點`);
  else if (totalDelta >= CLAIM) verdicts.push(`🟡 總勝率 ${pp(totalDelta)} 看起來變強，但有對局少於 500 場，樣本不足、不能宣稱`);
  else verdicts.push(`🟡 沒有退步，但總勝率 ${pp(totalDelta)} 未達「變強」門檻（3 個百分點）`);
}
if (small) verdicts.push('⚠ 有對局少於 500 場：以上只能當參考，正式結論要每個對局至少 500 場');
for (const v of verdicts) console.log(v);
process.exit(verdicts.some((v) => v.startsWith('🔴')) ? 1 : 0);
