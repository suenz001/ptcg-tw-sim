// v6.779 對戰分頁與積分賽避開重複對手。--src-base 用 v6.778 跑同一套案例。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { loadRanked, ADMIN, base, CFG_OPEN, DECK, NOW, P, PAIRING, pl, SEASON, U } from './lib/ranked-harness-v6698.mjs';
import { normEol } from './lib/eol-agnostic.mjs';
import { cssOf } from './lib/svelte-style-block.mjs';
import { pwLaunch } from './lib/pw.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const sha = 'e34f2440ee8632f798f32e5c880209c8a2258c2a';
const old = process.argv.includes('--src-base');
if (old && !hasBaseCommit(root, sha)) {
  shallowSkip('v6779 HEAD-FAIL', sha);
  process.exit(0);
}
function read(path) {
  if (!old) return normEol(readFileSync(join(root, path), 'utf8'));
  const blob = readBaseBlob(root, sha, path);
  assert.ok(blob.ok, path);
  return normEol(blob.out);
}
const server = read('oracle-admin/server_admin_patch.js');
const admin = read('oracle-admin/admin.html');
const game = read('src/routes/game/+page.svelte');
const ranked = read('src/routes/ranked/+page.svelte');
const panel = read('src/lib/ranked/RankedMatchPanel.svelte');
const tabs = read('src/lib/battle-entry/BattleTabs.svelte');
const deck = read('src/lib/battle-entry/DeckBar.svelte');
const errors = [];
let passed = 0;
async function check(label, fn) {
  try {
    await fn();
    console.log('通過 ' + label);
    passed++;
  } catch (err) {
    console.error('失敗 ' + label + ' ' + String(err.message).slice(0, 160));
    errors.push(label);
  }
}
function start(players, config = {}) {
  return loadRanked(server, base({
    rankedPlayers: players,
    rankedConfig: [{ _id: 'main', config: { ...CFG_OPEN.config, ...config } }],
  }), { with185: true });
}
async function joinQueue(l, n) {
  const res = await l.callAs(U(n), 'POST /api/ranked-match/join', { deckEntries: DECK }, '10.0.0.' + n);
  assert.equal(res.code, 200, JSON.stringify(res.body));
  assert.ok(!JSON.stringify(res.body).includes('@'), '不可回傳對手帳號');
  return res.body.state;
}
const history = (n, ...rows) => P(n, 1500, { recentOpponents: rows.reverse().map(([other, minutes]) => [U(other).email, NOW - minutes * 60000]) });
const pair = async (players, config = {}) => {
  const l = start(players, config);
  assert.equal(await joinQueue(l, 1), 'searching');
  return joinQueue(l, 2);
};
const settings = { repeatMinutes: 30, repeatLimit: 2 };
const first = history(1, [3, 1], [2, 2], [4, 4], [2, 10]);
const second = history(2, [4, 1], [1, 2], [3, 4], [1, 10]);

await check('A1 結算後重啟，雙方下一場仍避開彼此', async () => {
  const l = start([P(1, 1500), P(2, 1500)]);
  const match = PAIRING();
  l.data.rankedPairings = [{ ...match, status: 'done' }];
  const cfg = { ...CFG_OPEN.config, placementGames: 5, baseGain: 30, loseGain: 30, gapWeight: 25,
    dayResetHour: 0, dailyScoredCap: 50, pairDailyScoredCap: 3, tiers: [{ min: 0 }, { min: 1500 }] };
  const result = await l.api._rkApplyResult(match, 0, { gameId: 'g1', finalTurn: 4 }, cfg, NOW);
  assert.ok(result.ok);
  const saved = l.data.rankedMatches[0];
  assert.ok(saved.plan.every(step => !('recentOpponents' in step.set)), '結算計畫不可複製歷史');
  const players = [pl(l, U(1).email), pl(l, U(2).email)];
  assert.equal(await pair(players), 'searching');
  assert.deepEqual(players.map(p => p.recentOpponents[0]), [[U(2).email, NOW], [U(1).email, NOW]]);
});
await check('A2 只有先入列一方有紀錄，跨日仍避開', async () => {
  assert.equal(await pair([history(1, [2, 1500]), P(2, 1500)]), 'searching');
});
await check('A3 只有後入列一方有紀錄，不能連續配到同人', async () => {
  assert.equal(await pair([P(1, 1500), history(2, [1, 2])]), 'searching');
});
await check('A4 完整掃描與分差放寬都不能繞過限制，第三人加入可立即配對', async () => {
  const l = start([history(1, [2, 1]), history(2, [1, 1]), P(3, 1500)]);
  await joinQueue(l, 1);
  await joinQueue(l, 2);
  l.api._rqTryPair({ ...CFG_OPEN.config, matchRange: 100, matchRangeStep: 50, matchRangeMax: 400 }, NOW + 60000, true, SEASON);
  assert.equal(l.api._rqMatches.size, 0);
  assert.equal(await joinQueue(l, 3), 'found');
  assert.equal(l.api._rqMatches.size, 1);
});
await check('A5 30 分鐘內已交手兩場，隔了一場仍擋', async () => {
  assert.equal(await pair([first, second], settings), 'searching');
});
await check('A6 時間窗到期，仍在佇列即可配對', async () => {
  const l = start([first, second], settings);
  await joinQueue(l, 1);
  await joinQueue(l, 2);
  const cfg = { ...CFG_OPEN.config, ...settings, matchRange: 100, matchRangeStep: 50, matchRangeMax: 400 };
  l.api._rqTryPair(cfg, NOW + 20 * 60000 - 1, true, SEASON);
  assert.equal(l.api._rqMatches.size, 0);
  l.api._rqTryPair(cfg, NOW + 20 * 60000, true, SEASON);
  assert.equal(l.api._rqMatches.size, 1);
});
await check('A7 正對照：未達次數、時間窗關閉、舊資料均可配對', async () => {
  assert.equal(await pair([first, second], { ...settings, repeatLimit: 3 }), 'found');
  assert.equal(await pair([first, second], { ...settings, repeatMinutes: 0 }), 'found');
  assert.equal(await pair([P(1, 1500), P(2, 1500)]), 'found');
});
await check('A8 正對照：每日計分上限仍獨立生效', async () => {
  const l = start([P(1, 1500), P(2, 1500)]);
  const match = PAIRING();
  l.data.rankedPairings = [{ ...match, status: 'done' }];
  const cfg = { ...CFG_OPEN.config, placementGames: 5, baseGain: 30, loseGain: 30, gapWeight: 25,
    dayResetHour: 0, dailyScoredCap: 50, pairDailyScoredCap: 1, tiers: [{ min: 0 }, { min: 1500 }] };
  await l.api._rkApplyResult(match, 0, { gameId: 'g1', finalTurn: 4 }, cfg, NOW);
  const players = l.data.rankedPlayers.map(p => ({ ...p, rating: 1500, recentOpponents: [] }));
  assert.equal(await pair(players, { pairDailyScoredCap: 1, dayResetHour: 0 }), 'searching');
});
await check('A9 未計分對局與重試只記一次，取消後再排也避開', async () => {
  const l = start([P(1, 1500), P(2, 1500)]);
  const match = PAIRING();
  l.data.rankedPairings = [{ ...match, status: 'done' }];
  const cfg = { ...CFG_OPEN.config, placementGames: 5, baseGain: 30, loseGain: 30, gapWeight: 25,
    dayResetHour: 0, dailyScoredCap: 50, pairDailyScoredCap: 3, tiers: [{ min: 0 }, { min: 1500 }] };
  const play = () => l.api._rkApplyResult(match, 0, { gameId: 'g2', finalTurn: 2, blockReason: 'unbound' }, cfg, NOW);
  assert.equal((await play()).scored, false);
  await play();
  const players = l.data.rankedPlayers;
  assert.equal(players[0].games, 20);
  assert.equal(players[0].recentOpponents?.length, 1);
  assert.equal(players[1].recentOpponents?.length, 1);
  const q = start(players);
  await joinQueue(q, 1);
  assert.equal(await joinQueue(q, 2), 'searching');
  await q.callAs(U(2), 'POST /api/ranked-match/leave');
  assert.equal(q.api._rqQueue.has(U(2).uid), false);
  assert.equal(await joinQueue(q, 2), 'searching');
});
await check('A10 正對照：舊賽季交手不阻擋新賽季', async () => {
  const players = [history(1, [2, 1]), history(2, [1, 1])];
  for (const p of players) {
    p.seasonId = 'past';
    p._id = 'past__' + p.email;
  }
  assert.equal(await pair(players), 'found');
});
await check('B1 後台設定實際存取與上下限', async () => {
  const l = start([]);
  const save = async config => {
    const r = await l.callAs(ADMIN, 'POST /api/admin/ranked/config', { config });
    assert.equal(r.code, 200);
    return [r.body.config.repeatMinutes, r.body.config.repeatLimit];
  };
  assert.deepEqual(await save(settings), [30, 2]);
  assert.deepEqual(await save({ repeatMinutes: 99, repeatLimit: -2 }), [60, 1]);
  assert.deepEqual(await save({ repeatMinutes: -1, repeatLimit: 20 }), [0, 10]);
  assert.match(admin, /'repeatMinutes',.*0,60,1/);
  assert.match(admin, /'repeatLimit',.*1,10,1/);
  assert.match(admin, /'配對', \[.*'repeatMinutes','repeatLimit'/);
});
await check('C1 錦標賽只用一列牌組，放在三個子分頁之前', () => {
  const section = game.slice(game.indexOf('<BattleTabs active="tournament"'), game.indexOf('<BattleTabs active="game"'));
  assert.equal(section.match(/<DeckBar /g)?.length, 1);
  assert.match(section, /<DeckBar [^\n]*options=\{FIRST_PREF_TOURN\}[^\n]*\/>\s*<div class="tourn-tabs"/);
  assert.doesNotMatch(section, /class="be-[wn]"/);
  assert.doesNotMatch(section.slice(0, section.indexOf('<DeckBar ')), /\{#if tTab/);
});
await check('C2 賽季資訊位於積分賽牌組之後', () => {
  assert.match(ranked, /<RankedMatchPanel [^\n]*\{seasonChips\}/);
  assert.match(panel, /<DeckBar [\s\S]*?<section class="mt"[\s\S]*?\{@render seasonChips\(\)\}/);
  assert.match(ranked, /<span class="chip open">● 開放中/);
});
await check('C3 三頁共用外框與捲軸空間，手機保留安全區', () => {
  assert.match(tabs, /main\.be-hub/);
  assert.match(game, /class="lobby tourn-lobby" class:be-hub=/);
  assert.match(game, /class="lobby" class:be-hub=/);
  assert.match(ranked, /class="rk-page be-hub"/);
  assert.match(tabs, /scrollbar-gutter: stable/);
  assert.match(tabs, /padding: calc\(12px \+ var\(--safe-top, 0px\)\) 12px 24px/);
});
await check('C4 先後攻和選牌按鈕寬度不隨內容變動', () => {
  assert.match(deck, /grid-template-columns: 184px 108px/);
  assert.match(deck, /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(deck, /grid-template-rows: 42px 18px/);
});
await check('C5 瀏覽器量測三個入口與錦標賽子分頁', async () => {
  const browser = await pwLaunch('v6779 對戰分頁座標');
  if (!browser) return;
  try {
    const css = [game, read('src/lib/LobbyUnify.svelte'), read('src/lib/battle-entry/BattleHubCss.svelte'), ranked, tabs, deck]
      .map(cssOf).join('\n').replace(/:global\(((?:[^()]|\([^()]*\))*)\)/g, '$1');
    const page = await browser.newPage();
    const nav = '<div class="bt"><div class="bt-top"><span>PTCG</span><button class="bt-ver">更新</button></div><nav class="bt-tabs"><a>對戰</a><a>積分賽</a><a>錦標賽</a></nav></div>';
    const buttons = '<div class="db-act"><div class="db-pop"><button class="db-b"><span class="db-w">🪙 先後攻：</span><span class="db-n">🪙 </span>對手決定 ▾</button></div><div class="db-pop"><button class="db-b main">更換牌組 ▾</button></div></div>';
    const bar = '<section class="db"><div class="db-deck"><span class="dt" style="width:46px;height:64px"></span><div class="db-t"><small>我的牌組</small><b>很長的牌組名稱'.concat('測試'.repeat(20), '</b></div><span class="db-st">60 張・標準賽 ✓</span></div>', buttons, '</section>');
    const sub = '<div class="tourn-tabs"><button class="tourn-tab">賽事</button><button class="tourn-tab">排行</button><button class="tourn-tab">戰績</button></div>';
    for (const width of [320, 390, 699, 700, 1024, 1440]) {
      await page.setViewportSize({ width, height: 768 });
      const wide = width >= 1024 ? 'data-ui-wide' : '';
      await page.setContent('<!doctype html><html ' + wide + '><head><style>' + css +
        'body{margin:0;font-family:system-ui}html{--safe-top:20px;--ui-border:#999}</style></head><body></body></html>');
      const coords = await page.evaluate(({ nav, bar, sub }) => {
        const measure = (cls, content) => {
          document.body.innerHTML = '<main class="' + cls + '">' + nav + bar + content + '</main>';
          const nodes = [...document.querySelectorAll('.bt-tabs, .db, .db-b, .tourn-tab')];
          return nodes.map(e => {
            const r = e.getBoundingClientRect();
            return [r.x, r.y, r.width, r.height, e.scrollWidth - e.clientWidth];
          });
        };
        const game = measure('lobby be-hub', '<div style="height:1200px"></div>');
        const ranked = measure('rk-page be-hub', '');
        const events = measure('lobby tourn-lobby be-hub', sub + '<div style="height:1200px"></div>');
        const board = measure('lobby tourn-lobby be-hub', sub);
        return { game, ranked, events, board };
      }, { nav, bar, sub });
      assert.deepEqual(coords.ranked, coords.game, width + ' 積分賽');
      assert.deepEqual(coords.events.slice(0, 4), coords.game, width + ' 錦標賽');
      assert.deepEqual(coords.events, coords.board, width + ' 子分頁');
      assert.ok(coords.events.every(([x, y, w, h, overflow]) => x >= 0 && x + w <= width && h >= 44 && overflow <= 1), width + ' 按鈕超出');
    }
  } finally {
    await browser.close();
  }
});
console.log('v6779 ' + passed + ' 通過，' + errors.length + ' 失敗');
if (errors.length) process.exitCode = 1;
