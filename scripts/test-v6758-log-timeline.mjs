#!/usr/bin/env node
// v6.758 守衛：對戰紀錄時間軸排版＋官方用詞、公布欄排序按鈕顏色。
//   W 用詞　G 分組　R 畫面元件　C 選擇器　P 接線　Y HEAD-FAIL　Z 突變
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { buildAiBundle, loadLivePool, presetById, playGame, firstPlayerOf } from './lib/ai-sim-harness.mjs';
import ts from 'typescript';
import { compile } from 'svelte/compiler';
import { cssOf } from './lib/svelte-style-block.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'a66d5ed5d2d2de34047e6945b46d11773570613e';   // v6.757
const norm = (s) => s.replace(/\r\n/g, '\n');
const FILES = { word: 'src/lib/game/log_wording.ts', view: 'src/lib/game/log_view.ts', row: 'src/lib/game/LogRow.svelte', page: 'src/routes/game/+page.svelte', mob: 'src/routes/game/MobilePortraitBattle.svelte', posts: 'src/routes/deck-posts/+page.svelte' };
const CUR = Object.fromEntries(Object.entries(FILES).map(([k, p]) => [k, norm(readFileSync(join(ROOT, p), 'utf8'))]));
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.stack ?? e).slice(0, 900)); fail++; } }
const memo = new Map();
async function load(S) {
  const key = S.word + S.view; if (memo.has(key)) return memo.get(key);
  assert.ok(S.word && S.view, '沒有這個檔');
  const o = await build({ stdin: { contents: "export * from './log_view'; export * from './log_wording';", loader: 'ts', resolveDir: join(ROOT, 'src/lib/game') }, bundle: true, write: false, format: 'esm', logLevel: 'silent',
    plugins: [{ name: 'src', setup(b) { b.onLoad({ filter: /log_(wording|view)\.ts$/ }, (a) => ({ contents: a.path.endsWith('wording.ts') ? S.word : S.view, loader: 'ts', resolveDir: join(ROOT, 'src/lib/game') })); } }] });
  const m = await import('data:text/javascript;base64,' + Buffer.from(o.outputFiles[0].contents).toString('base64')); memo.set(key, m); return m;
}
// 真的卡池（卡名、招式、特性都用上，才驗得到「名字不可以被改寫」）
const CARDS = readdirSync(join(ROOT, 'static/cards')).filter((f) => f.endsWith('.json')).flatMap((f) => { const d = JSON.parse(readFileSync(join(ROOT, 'static/cards', f), 'utf8')); return Array.isArray(d) ? d : d.cards ?? []; });
const NM = new Map(); const namesOf = (M, players = ["小明", "小華"]) => { if (!NM.has(M.buildLogNames)) NM.set(M.buildLogNames, M.buildLogNames(CARDS)); return { ...NM.get(M.buildLogNames), players }; };
const link = (iid, n) => `\uE100${iid}\uE101${n}\uE102`, plain = (s) => s.replace(/\uE100[^\uE101]*\uE101([^\uE102]*)\uE102/g, '$1');
const get = load;

const PAIRS = [   // 站長核定的用詞表，一列至少一例（左＝引擎原文）
  ['小明 抽了 1 張牌（手牌 5 張）', '小明 抽出 1 張卡（手牌 5 張）'], ['交易：抽 2 張', '交易：抽出 2 張卡'],
  [`小明 將 ${link('a', '基本【惡】能量')} 附加到 ${link('b', '吉雉雞ex')}`, '小明 將 基本【惡】能量 附於 吉雉雞ex'], ['🔧 氣球 附加到 鬼斯', '氣球 附於 鬼斯'], ['空無強風：將能量改附於備戰寶可夢', '空無強風：將能量改附於備戰寶可夢'],
  ['搜到：吉雉雞ex、喵喵ex 加入手牌（牌庫已重洗）', '將 吉雉雞ex、喵喵ex 加入手牌，並重洗牌庫'], ['從棄牌取回：鬼斯', '從棄牌區將 鬼斯 加入手牌'], ['超級信號：從牌庫選 1 張超級進化寶可夢 ex 加手牌', '超級信號：從牌庫選擇 1 張超級進化寶可夢【ex】加入手牌'],
  ['放到備戰區：鬼斯、鬼斯', '將 鬼斯、鬼斯 放置於備戰區'], [`小明 將 ${link('a', '鬼斯')} 放到備戰區`, '小明 將 鬼斯 放置於備戰區'], ['戲法傳送門：選任意數量寶可夢放備戰', '戲法傳送門：選擇任意數量寶可夢放置於備戰區'],
  ['莉莉艾的決意：手牌洗回牌庫，抽 8 張', '莉莉艾的決意：將手牌放回牌庫並重洗，抽出 8 張卡'], ['裁判：雙方洗手牌各抽 4 張', '裁判：雙方玩家各自將手牌放回牌庫並重洗，各抽出 4 張卡'],
  ['凹洞：鬼斯 身上放 2 個指示物', '凹洞：鬼斯 身上放 2 個傷害指示物'], ['中毒：鬼斯 受到 10 傷害！', '中毒：鬼斯 受到 10 點傷害'], ['居民會館：自己寶可夢各回 10 HP', '居民會館：自己寶可夢各恢復 10 HP'],
  ['支配鎖鏈：將 吉雉雞ex 換到備戰區，派出 鬼斯 到戰鬥場（中毒）', '支配鎖鏈：吉雉雞ex 與 鬼斯 互換，鬼斯 中毒'], ['小華 送出了 吉雉雞ex！', '小華 將 吉雉雞ex 放置於戰鬥場'],
  ['小明 的 吉雉雞ex 使出「殘酷箭」！', '小明 的 吉雉雞ex 使用招式「殘酷箭」'], ['小明 使用了 多龍奇 的特性「偵查指令」！', '小明 的 多龍奇 使用特性「偵查指令」'], [`小明 打出競技場：${link('a', 'N的城堡')}！`, '小明 使用 N的城堡'],
  ['小明 取得了 1 張獎賞卡（剩餘 5 張）', '小明 獲得 1 張獎賞卡（剩餘 5 張）'], ['殘酷箭：鬼斯 昏厥！+1 張獎賞卡。', '殘酷箭：鬼斯 昏厥，獲得 1 張獎賞卡'], ['🎯 小明 先手', '小明 先攻'], ['小明 起手無基礎寶可夢，重抽懲罰 1 次 → 小華 可選擇多抽 1 張', '小明 最初的手牌沒有【基礎】寶可夢，重抽手牌 1 次，小華 最多可抽出 1 張卡'],
  ['惡之覺醒：自方備戰區無寶可夢', '惡之覺醒：自己的備戰區沒有寶可夢'], ['惡之覺醒：自身無能量可丟棄', '惡之覺醒：這隻寶可夢身上沒有附加能量可丟棄'], ['力量蛋白飲：本回合自己的【鬥】寶可夢招式傷害 +30', '力量蛋白飲：這個回合自己的【鬥】寶可夢招式的傷害 +30'], ['打水：棄牌區無基本水能量', '打水：棄牌區沒有基本【水】能量'],
];
const T = {};
T.words = async (S) => { const M = await get(S), n = namesOf(M); for (const [a, b] of PAIRS) assert.equal(plain(M.officialWording(a, n)), b);
  assert.equal(M.officialWording('指示物王 抽了 1 張牌（手牌 2 張）', namesOf(M, ['指示物王', '棄牌手'])), '指示物王 抽出 1 張卡（手牌 2 張）', '暱稱不可以被改寫'); assert.equal(plain(M.officialWording(`${link('i1', '寶可夢交替')}：選擇換入的備戰寶可夢`, n)), '寶可夢交替：選擇要互換的備戰寶可夢'); assert.ok(M.officialWording(`x ${link('i1', '鬼斯')}`, n).includes(link('i1', '鬼斯')), '卡片連結要留著');
  for (const c of new Set(CARDS.map((x) => x.name).filter(Boolean))) if (c.length >= 2) assert.equal(M.officialWording(`搜到：${c} 加入手牌`, n), `將 ${c} 加入手牌`, '卡名被改寫：' + c);
  for (const [k, v] of Object.entries({ word: S.word, view: S.view, row: S.row })) assert.ok(!/\(\?<[=!]/.test(v.replace(/^\s*(?:\/\/|\*|\/\*).*$/gm, '')), k + ' 不可以用 lookbehind（iOS 15 整頁打不開）');
};
/** 引擎所有 addLog 的字串樣板（變數換成代表值）。 */
let corpus = null;
function templates() {
  if (corpus) return corpus; const out = new Set(), walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((f) => f.isDirectory() ? walk(join(d, f.name)) : f.name.endsWith('.ts') ? [join(d, f.name)] : []);
  const val = (e) => /label|abilityName|attackName/.test(e) ? '惡之覺醒' : /(?:player|attacker|taker|spec|players\[).*\.name$/i.test(e) && !/Card/.test(e) ? '小明' : /name|links|Name/.test(e) ? '皮卡丘' : '2';
  const txt = (n, sf) => ts.isStringLiteralLike(n) ? [n.text] : ts.isTemplateExpression(n) ? [n.head.text + n.templateSpans.map((s) => val(s.expression.getText(sf)) + s.literal.text).join('')] : ts.isConditionalExpression(n) ? [...txt(n.whenTrue, sf), ...txt(n.whenFalse, sf)] : ts.isParenthesizedExpression(n) ? txt(n.expression, sf) : [];
  for (const f of walk(join(ROOT, 'src/lib/game'))) { const sf = ts.createSourceFile(f, readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true); (function v(n) { if (ts.isCallExpression(n) && /^add(?:Private)?Log$/.test(n.expression.getText(sf))) for (const a of n.arguments) for (const s of txt(a, sf)) if (/[\u4e00-\u9fff]/.test(s)) out.add(s.replace(/\s+/g, ' ')); if (ts.isPropertyAssignment(n) && n.name.getText(sf) === 'message') for (const s of txt(n.initializer, sf)) if (/[\u4e00-\u9fff]/.test(s)) out.add(s); ts.forEachChild(n, v); })(sf); }
  return corpus = [...out];
}
const BANNED = /棄牌區庫|丟棄[權賽]|放丟棄|不受到的|自方|己方|我方|對方|洗回|手卡|加手(?!牌)|備戰(?!區|寶可夢|準備)|(?<!傷害)指示物|抗性|先手|後手|起手|擊倒|KO|補血|回血|打出|送出了|派出|附加到|附給|抽了|能量牌|獎賞(?!卡|區)|KO|至多|這隻寶可夢夢|選擇擇|的的|於於|不受影響：|放置放置|沒有沒有|卡卡|牌庫並重洗.{0,2}牌庫/;
T.corpus = async (S) => { const M = await get(S), n = namesOf(M), L = templates(); assert.ok(L.length > 2500, '樣板數量不對：' + L.length);
  const bad = L.map((x) => [x, M.officialWording(x, n)]).filter(([, y]) => BANNED.test(y.replace(/「[^」]*」|『[^』]*』/g, '').replace(/^[^：]{1,24}：/, ''))); assert.deepEqual(bad.map((x) => x.join(' ⇒ ')), [], '還有不是官方用詞的紀錄（新的寫法要補 log_wording 規則）'); };
const E = (playerIndex, message, extra = {}) => ({ turn: 3, playerIndex, message, ...extra });
const show = (rows) => rows.filter((r) => r.kind !== 'skip').map((r) => r.kind === 'turn' ? `#${r.turn} ${r.who} ${r.side}` : [(r.check ? '~' : '') + (r.who ? r.who + '>' : '') + plain(r.head), ...r.res.map(plain)].join('|'));
T.group = async (S) => { const M = await get(S), v = (log, me = 0) => show(M.buildLogView(log, me, namesOf(M)));
  assert.deepEqual(v([E(null, '回合結束，換 小明 行動。'), E(0, '小明 抽了 1 張牌（手牌 8 張）'), E(0, '高級球：選擇 2 張手牌丟棄'), E(0, '高級球：丟棄 鬼斯、氣球'), E(0, '搜到：鬼斯 加入手牌（牌庫已重洗）'), E(0, '小明 使用了 N的索羅亞克ex 的特性「交易」！'), E(0, '交易：選 1 張手牌丟棄 → 抽 2 張'), E(0, '交易：丟棄 鬼斯'), E(0, '交易：抽 2 張')]),
    ['#3 小明 0', '抽出 1 張卡（手牌 8 張）', '使用 高級球', '|丟棄 鬼斯、氣球', '|將 鬼斯 加入手牌|重洗牌庫', 'N的索羅亞克ex 使用特性「交易」', '|丟棄 鬼斯', '|抽出 2 張卡'], '操作提示不列、結果收在動作下面');
  assert.deepEqual(v([E(null, '回合結束，換 小明 行動。'), E(0, '小明 的 吉雉雞ex 使出「殘酷箭」！'), E(0, '殘酷箭：選擇對手任一寶可夢造成 100 傷害'), E(null, '殘酷箭：鬼斯 昏厥！+1 張獎賞卡。'), E(0, '小明 取得了 1 張獎賞卡（剩餘 4 張）', { privateMessage: '小明 取得了 1 張獎賞卡：氣球（剩餘 4 張）' }), E(1, '小華 送出了 吉雉雞ex！')]),
    ['#3 小明 0', '吉雉雞ex 使用招式「殘酷箭」', '|選擇 1 隻對手的寶可夢，造成 100 點傷害', '|鬼斯 昏厥', '|獲得 1 張獎賞卡：氣球（剩餘 4 張）', '小華>將 吉雉雞ex 放置於戰鬥場'], '獎賞卡張數只寫一次；對手的動作寫出是誰');
  assert.deepEqual(v([E(null, '回合結束，換 小華 行動。'), E(1, '小華 的 超級耿鬼ex 使出「空無強風」，造成 230 點傷害！'), E(1, '小華 取得了 2 張獎賞卡（剩餘 0 張）'), E(null, '小華 取得所有獎賞卡，獲勝！'), E(null, '鬼斯 昏厥！小華 取得 2 張獎賞卡。')]), ['#3 小華 1', '超級耿鬼ex 使用招式「空無強風」|造成 230 點傷害', '|鬼斯 昏厥', '|獲得 2 張獎賞卡（剩餘 0 張）', '小華 獲得所有獎賞卡，獲勝'], '引擎先寫獎賞卡才寫昏厥 ⇒ 調成先昏厥');
  assert.deepEqual(v([E(null, '回合結束，換 小華 行動。'), E(1, '螺旋俯衝：抽到手牌滿 6（補 2 張）'), E(1, '「輝煌聲援」啟動：竹蘭的烈咬陸鯊ex 招式傷害 +30'), E(1, '小華 的 竹蘭的烈咬陸鯊ex 使出「螺旋俯衝」，造成 130 點傷害！【100(基礎) +30(輝煌聲援) = 130】'), E(null, '🔧 龐克頭盔：竹蘭的烈咬陸鯊ex 受到 40 傷害反擊！')]),
    ['#3 小華 1', '竹蘭的烈咬陸鯊ex 使用招式「螺旋俯衝」|抽卡直到手牌滿 6 張（抽出 2 張卡）', '|「輝煌聲援」：竹蘭的烈咬陸鯊ex 招式的傷害 +30', '|造成 130 點傷害【100(基礎) +30(輝煌聲援) = 130】', '|「龐克頭盔」：竹蘭的烈咬陸鯊ex 受到 40 點傷害反擊'], '先寫效果、再寫使用招式 ⇒ 標題在最前面');
  assert.deepEqual(v([E(0, '氣球：選擇要附加的寶可夢'), E(0, '🔧 氣球 附加到 鬼斯'), E(null, '中毒：鬼斯 受到 10 傷害！'), E(null, '回合結束，換 小華 行動。'), E(1, '喵喵ex：使用特性「殺手鐧捕捉」，從牌庫選擇 1 張支援者加入手牌'), E(1, '殺手鐧捕捉：將「席藍」加入手牌，並重洗牌庫'), E(1, '（繼續選擇下一步）'), E(null, '⚠ 這一步必須選擇，空的選擇沒有生效 —— 請在畫面上選一個。')]),
    ['將 氣球 附於 鬼斯', '~寶可夢檢查|中毒：鬼斯 受到 10 點傷害', '#3 小華 1', '喵喵ex 使用特性「殺手鐧捕捉」', '|將「席藍」加入手牌|重洗牌庫', '⚠ 這一步必須選擇，空的選擇沒有生效 —— 請在畫面上選擇一個']);
  const T0 = E(null, '回合結束，換 小明 行動。');
  assert.deepEqual(v([T0, E(0, '殺手鐧捕捉：將「裁判」加入手牌，並重洗牌庫'), E(0, '裁判：雙方洗手牌各抽 4 張')]).slice(2), ['使用 裁判|雙方玩家各自將手牌放回牌庫並重洗|各抽出 4 張卡'], '剛拿到的卡馬上使用 ⇒ 要有自己的標題');
  assert.deepEqual(v([T0, E(0, '好友寶芬：從牌庫選至多 2 隻 HP≤70 基礎寶可夢到備戰區'), E(0, '放到備戰區：鬼斯'), E(0, '好友寶芬：從牌庫選至多 1 隻 HP≤70 基礎寶可夢到備戰區'), E(0, '放到備戰區：喵喵ex')]).slice(1), ['使用 好友寶芬', '|將 鬼斯 放置於備戰區', '使用 好友寶芬', '|將 喵喵ex 放置於備戰區'], '同一張連用兩次');
  assert.deepEqual(v([T0, E(0, '小明 使用了 彷徨夜靈 的特性「咒詛炸彈」！'), E(0, '咒詛炸彈：彷徨夜靈 昏厥！對手待取 1 張獎賞卡'), E(1, '小華 取得了 1 張獎賞卡（剩餘 5 張）')]).slice(1), ['彷徨夜靈 使用特性「咒詛炸彈」', '|彷徨夜靈 昏厥', '小華>|獲得 1 張獎賞卡（剩餘 5 張）'], '不是這回合的玩家拿獎賞卡 ⇒ 寫出是誰');
  assert.deepEqual(v([T0, E(null, '中毒：鬼斯 受到 10 傷害！'), E(null, '鬼斯 因中毒傷害昏厥！'), E(0, '小明 取得了 1 張獎賞卡（剩餘 4 張）'), E(1, '小華 取得了 1 張獎賞卡（剩餘 3 張）')]).slice(1), ['~寶可夢檢查|中毒：鬼斯 受到 10 點傷害', '~|鬼斯 因中毒傷害昏厥', '~小明>|獲得 1 張獎賞卡（剩餘 4 張）', '~小華>|獲得 1 張獎賞卡（剩餘 3 張）']);
  assert.deepEqual(v([T0, E(0, '小明 的 多龍巴魯托ex 使出「幻影奇襲」，造成 200 點傷害！'), E(0, '小明 取得了 2 張獎賞卡（剩餘 2 張）'), E(null, '幻影奇襲：鬼斯 昏厥！+1 張獎賞卡。'), E(null, '喵喵ex 昏厥！小明 取得 1 張獎賞卡。')]).slice(2), ['|鬼斯 昏厥', '|喵喵ex 昏厥', '|獲得 2 張獎賞卡（剩餘 2 張）'], '多隻昏厥');
  assert.deepEqual(show(M.mergeLogRows(M.buildLogView([T0, E(0, '小明 的 鬼斯 使出「抓」，造成 20 點傷害！'), E(1, '👻 影藏（超級耿鬼ex 的特性）：A → B 獲得的獎賞卡 -1 張'), E(0, '小明 取得了 1 張獎賞卡（剩餘 4 張）')], 0, namesOf(M))).map((x) => x.row)).slice(2), ['小華>|影藏（超級耿鬼ex 的特性）：A，B 獲得的獎賞卡 -1 張', '|獲得 1 張獎賞卡（剩餘 4 張）'], '手機：不可以把自己的獎賞卡併到「小華」那一列');
  const w = (log, players) => show(M.buildLogView(log, 0, namesOf(M, players)));
  assert.deepEqual(w([E(null, '小明 二號 完成準備。'), E(null, '回合結束，換 選 行動。')], ['小明', '小明 二號']).slice(0, 1), ['小明 二號>完成對戰準備']); assert.deepEqual(w([E(null, '回合結束，換 選 行動。'), E(0, '選 抽了 1 張牌（手牌 3 張）'), E(null, '丟 取得所有獎賞卡，獲勝！')], ['選', '丟']), ['#3 選 0', '抽出 1 張卡（手牌 3 張）', '丟 獲得所有獎賞卡，獲勝'], '單字暱稱');
  assert.deepEqual(w([E(null, 'Setup 完成！甲 先手行動中。'), E(1, '甲 抽了 1 張牌（手牌 7 張）')], ['甲', '甲']), ['#3 甲 1', '抽出 1 張卡（手牌 7 張）'], '雙方同名'); assert.deepEqual(w([E(null, '回合結束，換 喵喵ex 行動。'), E(0, '喵喵ex 的 鬼斯 使出「抓」！'), E(null, '喵喵ex 昏厥！小華 取得 2 張獎賞卡。')], ['喵喵ex', '小華']).slice(2), ['|喵喵ex 昏厥，小華 獲得 2 張獎賞卡'], '暱稱等於卡名'); assert.equal(M.isPrompt('選擇跳過，不附能量'), false);
  const secret = [E(1, '小華 取得了 1 張獎賞卡（剩餘 5 張）', { privateMessage: '小華 取得了 1 張獎賞卡：鬼斯（剩餘 5 張）' })]; assert.ok(!v(secret, 0).join().includes('鬼斯') && !v(secret, null).join().includes('鬼斯'), '對手與戰報看不到私有訊息'); assert.ok(v(secret, 1).join().includes('鬼斯'));
  const log = [E(0, '高級球：選擇 2 張手牌丟棄'), E(0, '高級球：丟棄 鬼斯'), E(0, '搜到：鬼斯 加入手牌')], rows = M.buildLogView(log, 0, namesOf(M)); assert.equal(rows.length, 3, '一筆 log 一列（回放定位靠索引）'); assert.deepEqual(M.mergeLogRows(rows).map((x) => [x.key, x.row.head, x.row.res]), [[0, '使用 高級球', ['丟棄 鬼斯', '將 鬼斯 加入手牌']]], '手機：同一個動作併成一列');
  assert.equal(rows[0].res.length, 0, '合併不可以改到原本的列');
  for (const s of ['選擇「是」，造成 100 點傷害', '未選擇任何卡，並重洗牌庫', '選擇的目標不合法，取消附加', '選擇 1 隻對手的寶可夢，造成 100 點傷害']) assert.equal(M.isPrompt(s), false, '不可以藏起來：' + s); for (const s of ['選擇 1 張手牌丟棄', '從牌庫選擇最多 2 張【基礎】寶可夢放置於備戰區', '選擇要附加的寶可夢']) assert.equal(M.isPrompt(s), true, s);
};
let games = null;
T.sim = async (S) => { const M = await get(S);   // 真的對局：每次使用物品／支援者，畫面上都要有一個「使用 ○○」；昏厥與獎賞卡一個都不能少
  if (!games) { const mod = await buildAiBundle(ROOT, {}), pool = loadLivePool(ROOT); games = [['__preset_n_zoroark__', '__preset_marrune_dragapult__', 1], ['__preset_marrune_dragapult__', '__preset_mbg__', 2], ['__preset_cynthia_garchomp__', '__preset_n_zoroark__', 3]].map(([a, b, seed]) => { const plays = []; let end = null; playGame({ mod, pool, decks: [presetById(mod, a), presetById(mod, b)], agents: [0, 1].map(() => (st, i) => mod.aiNew(st, pool, i)), seed, firstPlayer: firstPlayerOf(seed), onStep: (p, act, n, who) => { const iid = act.iid ?? act.cardIid ?? act.trainerIid, c = act.type === 'PLAY_TRAINER' ? pool.get(p.players[who].hand.find((x) => x.iid === iid)?.cardId) : null; if (c && (c.subtype === 'Item' || c.subtype === 'Supporter')) plays.push(c.name); end = n; } }); return { plays, log: end.log }; }); }
  for (const g of games) { assert.ok(g.plays.length > 15, '模擬對局沒有用卡'); const rows = M.buildLogView(g.log, 0, namesOf(M, ['A', 'B'])), txt = rows.flatMap((r) => [r.head, ...r.res]).map(plain), count = (l) => { const o = {}; for (const x of l) o[x] = (o[x] ?? 0) + 1; return o; };
    assert.deepEqual(count(rows.map((r) => /^使用 (.+)$/.exec(plain(r.head))?.[1]).filter((n) => namesOf(M).kinds.get(n) === 'item')), count(g.plays)); assert.equal(txt.filter((x) => /獲得 \d+ 張獎賞卡.*剩餘/.test(x)).length, g.log.filter((e) => / 取得了 \d+ 張獎賞卡/.test(e.message)).length); const ko = (l) => l.filter((x) => /昏厥(?:！|$|，)/.test(x) && !/不會|避免|若太晶|影藏/.test(x)).length; assert.equal(ko(txt), ko(g.log.map((e) => plain(e.message)))); }
};
T.row = async ({ row }) => { assert.ok(row, '沒有這個檔'); const js = compile(row, { filename: 'LogRow.svelte', generate: 'server' }).js.code;
  const o = await build({ stdin: { contents: js + "\nexport { render } from 'svelte/server';", loader: 'js', resolveDir: join(ROOT, 'src/lib/game') }, bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent', banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(" + JSON.stringify(join(ROOT, 'package.json')) + ');' } });
  const { default: C, render } = await import('data:text/javascript;base64,' + Buffer.from(o.outputFiles[0].contents).toString('base64')), R = (x, p = {}) => render(C, { props: { row: { kind: 'row', side: 0, check: false, turn: 3, who: '', head: '', res: [], priv: false, tone: '', ...x }, me: 0, cards: ['鬼斯'], players: ['小明', '小華'], ...p } }).body.replace(/<!--.*?-->/g, '');
  assert.match(R({ kind: 'turn', who: '小明' }, { time: '04:12' }), /lr-turn mine[^>]*><b[^>]*>第 3 回合<\/b><span[^>]*>小明<\/span><small[^>]*>04:12/); assert.match(R({ kind: 'turn', side: 1, who: '小華' }), /lr-turn opp/);
  assert.match(R({ head: `使用 ${link('x', '鬼斯')}` }), /<button type="button" class="lr-card[^"]*">鬼斯<\/button>/); assert.match(R({ res: ['鬼斯 昏厥'] }), /lr-res ko/); assert.doesNotMatch(R({ res: ['鬼斯 不會昏厥'] }), /lr-res ko/); assert.match(R({ res: ['獲得 1 張獎賞卡（剩餘 4 張）'] }), /lr-res prize/); assert.match(R({ head: 'x' }, { compact: true }), /compact/); assert.equal(R({ kind: 'skip' }).trim(), '');
};
T.css = ({ posts }) => { const scan = (s) => { const css = (s.includes('</style>') ? cssOf(s) : '').replace(/\/\*[\s\S]*?\*\//g, ''), bad = []; for (const m of css.matchAll(/([^{}]+)\{/g)) { const sel = m[1].split(/,(?![^()]*\))/).map((x) => x.trim()); for (const a of sel) for (const st of ['.active', '.on', '.sel', '.selected']) if (a.endsWith(st) && sel.includes(a.slice(0, -st.length))) bad.push(a); } return bad; };
  assert.deepEqual(scan(posts), [], '公布欄：沒選到的按鈕不可以跟已選的同一組樣式'); const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((f) => f.isDirectory() ? walk(join(d, f.name)) : f.name.endsWith('.svelte') ? [join(d, f.name)] : []); for (const f of walk(join(ROOT, 'src'))) if (!f.includes('deck-posts')) assert.deepEqual(scan(readFileSync(f, 'utf8')), [], f); };
T.wire = ({ page, mob }) => { assert.ok(page.includes('buildLogView(logShown, myIdx, logNames, _logCache)') && page.includes('{#each buildLogView(tMatchLog.log, null, tMatchLogView) as row, i}') && page.split('{logLineText(_sum.text, logNames)}').length === 3); assert.ok(page.includes('{#if _row && _row.kind !== \'skip\'}') && /while \(at < logRows\.length && logRows\[at\]\?\.kind === 'skip'\) at\+\+;/.test(page), '定位到沒畫出來的列 ⇒ 找最近的'); assert.ok(mob.includes('mergeLogRows(buildLogView(logShown, myIdx, logNames, _logCache))') && /<LogRow row=\{r\.row\}[^\n]* compact /.test(mob)); };
for (const [k, n] of Object.entries({ words: 'W1 站長核定的用詞表；卡名、暱稱、卡片連結不動；不用 lookbehind', corpus: 'W2 引擎全部紀錄樣板轉換後都沒有非官方說法', group: 'G 分組、順序、隱藏提示、私有訊息', sim: 'S 真實模擬對局：使用的卡、昏厥、獎賞卡一個不漏', row: 'R 畫面元件', css: 'C 公布欄按鈕與全站同類選擇器', wire: 'P 桌機、手機、回放、戰報都接上' })) await t(n, () => T[k](CUR));
await t('Y1 HEAD-FAIL：v6.757 每一項都要失敗', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6758 Y1', '由 Z1 突變涵蓋'); return; }
  const O = Object.fromEntries(Object.entries(FILES).map(([k, p]) => { const r = readBaseBlob(ROOT, BASE, p); return [k, r.ok ? norm(r.out) : '']; })), ok = []; for (const [k, f] of Object.entries(T)) { try { await f(O); ok.push(k); } catch { /* 預期 */ } } assert.deepEqual(ok, []);
});
await t('Z1 突變都要翻紅', async () => {
  const alive = [], mut = async (k, a, b, f) => { assert.equal(CUR[k].split(a).length - 1, 1, '突變錨點數量不對：' + a); try { await f({ ...CUR, [k]: CUR[k].replace(a, () => b) }); alive.push(a); } catch { /* 預期 */ } };
  await mut("word", "of [...names.players].sort(", "of ([] as string[]).sort(", T.words); await mut('word', "for (const n of names.cards) if (n.length >= 2 && s.includes(n)) s = s.split(n).join(keep(n));", '', T.words); await mut('word', "notAfter(/傷害$/, /指示物/g, '傷害指示物')", "[/(?<!傷害)指示物/g, '傷害指示物']", T.words); await mut('word', "[/抗性/g, '抵抗力'],", '', T.corpus); await mut('word', '=== not) return a[0];', '=== !not) return a[0];', T.words);
  await mut('view', 'if (isPrompt(body)) {', 'if (false) {', T.group); await mut('view', "if (k === 'ability' || k === 'attack') labels.add(m[1]);", 'labels.add(m[1]);', T.group); await mut('view', ' && !(last.who && !last.head && last.side !== r.side)', '', T.group); await mut('view', 'const again = known &&', 'const again = false &&', T.sim); await mut('word', '棄(?!牌|權|賽)', '棄(?!牌)', T.corpus); await mut('view', '        if (at && pre.length) {', '        if (false) {', T.group); await mut('view', 'viewer !== null && e.playerIndex === viewer', 'viewer !== null', T.group); await mut('view', '      if (lastPrize) {', '      if (false) {', T.group); await mut('view', "row: { ...r, res: [...r.res] }", 'row: r', T.group); await mut('view', 'if (row.head && owner !== actor) row.who', 'if (false) row.who', T.group);
  await mut('row', '不會|防止', '防止', T.row); await mut('row', "row.side === (me ?? 0) ? 'mine' : 'opp'", "row.side === (me ?? 0) ? 'opp' : 'mine'", T.row); await mut('posts', ".pager button { color: var(--ui-text); border-color: var(--ui-border); }   /* ⭐v6.758", '.pager button,   /* ⭐v6.758', T.css); assert.deepEqual(alive, []);
});
console.log(`\n=== v6.758：${pass} PASS / ${fail} FAIL ===`);
if (fail) process.exitCode = 1;
