import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { compile } from 'svelte/compiler';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';
import { pwLaunch } from './lib/pw.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const BASE = '60261f97987b90c4c30b579188d4364cf6e4a06d';
const PAGE = 'src/routes/game/+page.svelte';
const MOBILE = 'src/routes/game/MobilePortraitBattle.svelte';
const useBase = process.argv.includes('--src-base');
if (useBase && !hasBaseCommit(ROOT, BASE)) {
  shallowSkip('v6705 空過回合舊版反證', '需要 v6.704 Git 物件');
  process.exit(0);
}
function read(path) {
  if (!useBase) return normEol(readFileSync(join(ROOT, path), 'utf8'));
  const blob = readBaseBlob(ROOT, BASE, path);
  assert.ok(blob.ok, '找不到 v6.704 原始碼 ' + path);
  return normEol(blob.out);
}

let source = read(PAGE);
let mobile = read(MOBILE);
const ACTIVITY = 'src/lib/game/turn-activity.ts';
let activity = useBase ? null : read(ACTIVITY);
const mutations = {
  desktop: ['page', 'onclick={requestEndTurn}>跳過攻擊', 'onclick={()=>dispatch(GameActions.endTurn())}>跳過攻擊'],
  mobile: ['mobile', 'onclick={onEndTurn}>⏭ 結束回合', 'onclick={()=>onAction(GameActions.endTurn())}>⏭ 結束回合'],
  stale: ['page', 'if (key === emptyOnlineTurnKey()) void dispatch', 'if (key !== null) void dispatch'],
  local: ['page', "if (mode !== 'online') return dispatch(GameActions.endTurn());", ''],
  busy: ['page', 'if (key === null || actionSending || isSyncing) return;', 'if (key === null) return;'],
  nullField: ['page', 'current.endTurnActiveIidAtEnd != null', 'current.endTurnActiveIidAtEnd !== undefined'],
  rejectedRecord: ['activity', "type === 'play_hand'", "type !== 'discard'"],
};
const mutation = process.argv.find((x) => x.startsWith('--mutate='))?.slice(9);
if (mutation) {
  assert.ok(!useBase && Object.hasOwn(mutations, mutation), '未知突變');
  const [where, from, to] = mutations[mutation];
  const input = where === 'page' ? source : where === 'mobile' ? mobile : activity;
  assert.equal(input.split(from).length, 2, '突變錨點須唯一');
  if (where === 'page') source = input.replace(from, to);
  else if (where === 'mobile') mobile = input.replace(from, to);
  else activity = input.replace(from, to);
}

const controller = source.match(/\/\/ >>> v6705-empty-turn-confirmation\n([\s\S]*?)\/\/ <<< v6705-empty-turn-confirmation/)?.[1] ?? '';
const template = source.match(/  \{#if showEmptyTurnConfirmation\}[\s\S]*?  \{\/if\}/)?.[0] ?? '';
assert.equal(Boolean(controller), Boolean(template), '確認視窗與狀態必須一起接線');
const fromButton = (text, label) => {
  const buttons = [...text.matchAll(/<button\b[^>]*(?:=>[^>]*)?>[\s\S]*?<\/button>/g)];
  const matches = buttons.filter(([html]) => html.endsWith('>' + label + '</button>'));
  assert.ok(matches.length >= 1, '找不到按鈕 ' + label);
  const match = matches.find(([html]) => html.includes('onclick={'));
  assert.ok(match, '找不到可操作按鈕 ' + label);
  return match[0];
};
const desktopBtn = fromButton(source, '跳過攻擊 →');
const endBtn = fromButton(source, '⏭ 結束回合');
const phoneBtn = fromButton(mobile, '⏭ 結束回合');
const desktopHandler = desktopBtn.match(/onclick=\{(.*)\}>跳過攻擊/)?.[1];
const endHandler = endBtn.match(/onclick=\{(.*)\}>⏭ 結束回合/)?.[1];
const phoneHandler = phoneBtn.match(/onclick=\{(.*)\}>⏭ 結束回合/)?.[1];
const phoneWiring = source.match(/onEndTurn=\{(\w+)\}/)?.[1] ?? 'dispatch';
assert.ok(desktopHandler && endHandler && phoneHandler, '三個手動入口必須擷取成功');

const common = `
  import { GameActions } from './src/lib/game/actions.ts';
  ${controller ? "import { hasTakenTurnAction } from './src/lib/game/turn-activity.ts';" : ''}
  const hasPendingActions = (g) => !!g.pendingSelection || g.pendingPrizes?.some((n) => n > 0)
    || g.players.some((p) => p.active === null);
  function player(name) { return { name, active: { iid: name } }; }
  function emptyGame(extra = {}) {
    return { id: 'game-1', phase: 'playing', turn: 2, turnPhase: 'main', currentTurnStartTime: 123,
      activePlayerIndex: 1, players: [player('對手'), player('玩家')],
      log: [{ turn: 2, playerIndex: 1, message: '玩家 抽了 1 張牌（手牌 7 張）' }], ...extra };
  }
`;
const contextState = `
  let game = $state(emptyGame()), mode = $state('online'), canAct = $state(true), myPlayerIndex = $state(1);
  let actionSending = $state(false), isSyncing = $state(false), isTournament = $state(false);
  let attackGateLocked = $state(false), roomCode = $state('room-1'), tActiveRoom = $state('tourn-1');
  const actionBusy = false, pendingSelection = null, myIdx = 1;
  const actions = [];
  function dispatch(action) { if (canAct && game && (mode !== 'online' || game.activePlayerIndex === myPlayerIndex)) actions.push(action.type); }
  const onAction = dispatch;
`;
const unit = await build({
  stdin: { resolveDir: ROOT, loader: 'ts', contents: `
    ${common}
    export function fixture() {
      const $state = (x) => x, $effect = () => {}, $derived = (x) => x;
      ${contextState}
      ${controller}
      const onEndTurn = ${phoneWiring};
      return {
        desktop: ${desktopHandler}, phone: ${phoneHandler}, desktopEnd: ${endHandler},
        confirm: ${controller ? 'confirmEmptyTurn' : '() => {}'},
        cancel: ${controller ? '() => { emptyTurnConfirmation = null; }' : '() => {}'},
        modal: () => ${controller ? 'emptyTurnConfirmation !== null && emptyTurnConfirmation === emptyOnlineTurnKey()' : 'false'},
        actions, game: () => game,
        set(cfg) {
          if ('game' in cfg) game = cfg.game;
          if ('mode' in cfg) mode = cfg.mode;
          if ('canAct' in cfg) canAct = cfg.canAct;
          if ('myPlayerIndex' in cfg) myPlayerIndex = cfg.myPlayerIndex;
          if ('actionSending' in cfg) actionSending = cfg.actionSending;
          if ('attackGateLocked' in cfg) attackGateLocked = cfg.attackGateLocked;
          if ('isTournament' in cfg) isTournament = cfg.isTournament;
          if ('tActiveRoom' in cfg) tActiveRoom = cfg.tActiveRoom;
        },
      };
    }` },
  bundle: true, platform: 'node', format: 'esm', write: false, tsconfigRaw: {},
  plugins: activity === null ? [] : [{ name: 'turn-activity-fixture', setup(builder) {
    builder.onLoad({ filter: /turn-activity\.ts$/ }, () => ({ contents: activity, loader: 'ts' }));
  } }],
});
const { fixture } = await import('data:text/javascript;base64,' + Buffer.from(unit.outputFiles[0].text).toString('base64'));

let pass = 0, fail = 0;
async function check(id, label, fn) {
  try { await fn(); pass++; console.log('PASS', id, label); }
  catch (e) { fail++; console.error('FAIL', id, label, '\n', e.message); }
}
function autoDrawOnly(name) {
  return { turn: 2, playerIndex: 1, message: name };
}
for (const [id, entry] of [['A1', 'desktop'], ['A2', 'phone']]) {
  await check(id, '空回合手動結束先顯示詢問，只在確認後送出一次', () => {
    const view = fixture();
    view[entry]();
    assert.equal(view.modal(), true);
    assert.deepEqual(view.actions, []);
    view.confirm();
    view.confirm();
    assert.deepEqual(view.actions, ['END_TURN']);
  });
}
await check('A3', '取消後沒有送出，再按仍詢問', () => {
  const view = fixture();
  view.desktop();
  assert.equal(view.modal(), true);
  view.cancel();
  assert.equal(view.modal(), false);
  assert.deepEqual(view.actions, []);
  view.desktop();
  assert.equal(view.modal(), true);
});
await check('A4', '錦標賽新回合的 null 欄位仍需詢問', () => {
  const view = fixture();
  view.set({ isTournament: true, game: { ...view.game(), endTurnActiveIidAtEnd: null } });
  view.phone();
  assert.equal(view.modal(), true);
  assert.deepEqual(view.actions, []);
});
await check('A5', '取消後跨房、換手、換局或已進入結算時不能確認舊提示', () => {
  for (const change of [
    (view) => view.set({ tActiveRoom: 'tourn-2' }),
    (view) => view.set({ game: { ...view.game(), id: 'game-2' } }),
    (view) => view.set({ game: { ...view.game(), currentTurnStartTime: 321 } }),
    (view) => view.set({ game: { ...view.game(), activePlayerIndex: 0 }, myPlayerIndex: 0 }),
    (view) => view.set({ game: { ...view.game(), turnPhase: 'end' } }),
    (view) => view.set({ game: { ...view.game(), pendingSelection: { actorIdx: 1 } } }),
    (view) => view.set({ canAct: false }),
  ]) {
    const view = fixture();
    view.set({ isTournament: true });
    view.desktop();
    assert.equal(view.modal(), true);
    change(view);
    assert.equal(view.modal(), false);
    view.confirm();
    assert.deepEqual(view.actions, []);
  }
});
await check('A6', '在途動作期間不能確認，完成後仍可確認同一回合', () => {
  const view = fixture();
  view.set({ isTournament: true, actionSending: true });
  view.desktop();
  view.confirm();
  assert.deepEqual(view.actions, []);
  view.set({ actionSending: false });
  view.confirm();
  assert.deepEqual(view.actions, ['END_TURN']);
});
await check('B1', '招式結算、既有結束回合續接與本機對戰保持直接換手', () => {
  const set = [
    { mode: 'local' }, { turnPhase: 'end' },
    { endTurnActiveIidAtEnd: '玩家' },
  ];
  for (const opts of set) {
    const view = fixture();
    view.set('mode' in opts ? opts : { game: { ...view.game(), ...opts } });
    view.desktopEnd();
    assert.deepEqual(view.actions, ['END_TURN']);
    assert.equal(view.modal(), false);
  }
});
await check('B2', '出招、放牌、附能、撤退或使用手牌特性後直接結束', () => {
  const view = fixture();
  view.game().players[1].currentTurnActions = [{ type: 'play_hand' }];
  view.phone();
  assert.deepEqual(view.actions, ['END_TURN']);
  const secondAttack = fixture();
  secondAttack.game().festivalDancePendingSecondAttack = { idx: 1 };
  secondAttack.phone();
  assert.deepEqual(secondAttack.actions, ['END_TURN']);
  for (const field of ['energyAttachedThisTurn', 'supporterPlayedThisTurn', 'retreatedThisTurn', 'abilityNamesUsedThisTurn', 'handAbilityUsedIidsThisTurn']) {
    const view = fixture();
    view.game().players[1][field] = field.endsWith('UsedThisTurn') || field === 'handAbilityUsedIidsThisTurn' ? ['used'] : true;
    view.phone();
    assert.deepEqual(view.actions, ['END_TURN'], field);
  }
  for (const field of ['stadiumUsedThisTurn', 'stadiumPlayedThisTurn']) {
    const view = fixture();
    view.game()[field] = [false, true];
    view.desktop();
    assert.deepEqual(view.actions, ['END_TURN'], field);
  }
});
await check('B3', '化石、使用場上特性或自己回合完成補位算實際操作', () => {
  const messages = [
    '玩家 將 化石 作為【基礎】寶可夢放到備戰區（HP60／【無】）',
    '玩家 將備戰區的 化石 丟棄到棄牌區（非昏厥）',
    '玩家 將戰鬥場的 化石 丟棄到棄牌區（非昏厥）',
    '玩家 送出了 寶可夢！',
    '玩家 使用了 寶可夢 的特性「烈火亂舞」！',
  ];
  for (const message of messages) {
    const view = fixture();
    view.game().log.push(autoDrawOnly(message));
    view.desktop();
    assert.deepEqual(view.actions, ['END_TURN'], message);
  }
});
await check('A7', '前次回合、對手、自動抽牌和只有拒絕訊息的動作不算', () => {
  const view = fixture();
  view.game().players[1].currentTurnActions = ['discard', 'attack', 'retreat', 'use_ability'].map((type) => ({ type }));
  view.game().stadiumUsedThisTurn = [true, false];
  view.game().log.unshift(
    autoDrawOnly('玩家 送出了 寶可夢！'),
    { turn: 2, playerIndex: null, message: '回合結束，換 玩家 行動。' },
  );
  view.desktop();
  assert.equal(view.modal(), true);
  assert.deepEqual(view.actions, []);
});
await check('B4', '觀戰、回放或未輪到自己的情況不送出也不開提示', () => {
  for (const props of [{ canAct: false }, { myPlayerIndex: 0 }]) {
    const view = fixture();
    view.set(props);
    view.desktop();
    assert.equal(view.modal(), false);
    assert.deepEqual(view.actions, []);
  }
});

if (!useBase && !mutation) {
  const browser = await pwLaunch('v6705 空過回合原生確認視窗');
  if (browser) try {
    const app = `
      <script lang="ts">
      import type { GameState } from './src/lib/game/types.ts';
      import EndTurnConfirmation from './src/routes/game/EndTurnConfirmation.svelte';
      ${common}
      ${contextState}
      ${controller}
      const onEndTurn = ${phoneWiring};
      const backgroundKeys = [];
      window.addEventListener('keydown', (event) => backgroundKeys.push(event.key));
      window.fixture = { actions, backgroundKeys, next() { game = { ...game, turn: game.turn + 1 }; } };
      </script>
      <section aria-label="桌機">${desktopBtn}</section>
      <section aria-label="手機">${phoneBtn}</section>
      ${template}
    `;
    const compiled = compile(app, { filename: join(ROOT, 'test-turn-confirm.svelte'), generate: 'client' });
    const bundle = await build({
      stdin: { resolveDir: ROOT, loader: 'js', contents:
        'import { mount } from "svelte";' + compiled.js.code
        + 'mount(' + (compiled.js.code.match(/export default function (\w+)/)?.[1] ?? '') + ', {target:document.body});' },
      bundle: true, platform: 'browser', format: 'iife', write: false, tsconfigRaw: {},
      plugins: [{ name: 'turn-dialog', setup(builder) {
        builder.onLoad({ filter: /\.svelte$/ }, ({ path }) => ({
          contents: compile(readFileSync(path, 'utf8'), { filename: path, generate: 'client', css: 'injected' }).js.code,
          loader: 'js',
        }));
      } }],
    });
    for (const [id, size, label] of [['C1', { width: 1280, height: 800 }, '桌機'], ['C2', { width: 320, height: 600 }, '手機']]) {
      await check(id, label + '確認視窗可取消／確認且完整位於畫面內', async () => {
        const page = await browser.newPage({ viewport: size });
        try {
          await page.addScriptTag({ content: bundle.outputFiles[0].text });
          const dialog = page.getByRole('dialog', { name: '確定結束回合？' });
          const button = page.getByRole('region', { name: label }).getByRole('button');
          await button.click();
          await dialog.waitFor();
          assert.equal(await page.evaluate(() => document.activeElement.textContent), '繼續回合');
          const bounds = await dialog.boundingBox();
          assert.ok(bounds && bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= size.width
            && bounds.y + bounds.height <= size.height);
          await page.keyboard.press('Escape');
          await dialog.waitFor({ state: 'hidden' });
          assert.deepEqual(await page.evaluate(() => window.fixture.actions), []);
          assert.deepEqual(await page.evaluate(() => window.fixture.backgroundKeys), []);
          await button.click();
          await page.evaluate(() => window.fixture.next());
          await dialog.waitFor({ state: 'hidden' });
          await button.click();
          await dialog.getByRole('button', { name: '確認結束回合' }).click();
          assert.deepEqual(await page.evaluate(() => window.fixture.actions), ['END_TURN']);
        } finally { await page.close(); }
      });
    }
  } finally { await browser.close(); }
}
console.log('PASS', pass, '/ FAIL', fail);
process.exitCode = Number(fail > 0);
