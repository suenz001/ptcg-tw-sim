#!/usr/bin/env node
// v6.749 守衛：發起社群賽後，報名資訊的先後攻要顯示發起時選的那一個（玩家回報「被自動改成隨機」）
//   查證結果：伺服器存的、對局用的一直都是發起時的設定；錯的是畫面——發起時沒有把先後攻記在本機，顯示時找不到就寫「隨機」。
import './lib/v6773-server-globals.mjs';   // v6.773 補丁最上層的共用函式
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '1b88f086989b6adc8ea283d15617225a645f90b2';   // v6.748
const FILE = 'src/routes/game/+page.svelte', norm = (s) => s.replace(/\r\n/g, '\n');
const GAME = norm(readFileSync(join(ROOT, FILE), 'utf8')), SRV = norm(readFileSync(join(ROOT, 'oracle-admin/server_admin_patch.js'), 'utf8'));
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.message ?? e).slice(0, 300)); fail++; } }
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i >= 0 && j > i, '找不到：' + a); return s.slice(i, j); };
const js = (s) => s.replace(/: Record<string, string>/g, '').replace(/\((\w+): string \| undefined \| null\)/g, '($1)').replace(/\((eventId): string, (pref): string\)/g, '($1, $2)').replace(/\((\w+): string\)/g, '($1)').replace(/\): (string \| null|string|void) \{/g, ') {').replace(/\(sum: number, e: any\)/g, '(sum, e)').replace(/catch \(e: any\)/g, 'catch (e)');
/** 把發起、記錄、顯示三段原文抽出來跑：回傳報名資訊那一行的先後攻（沒有顯示 ⇒ null）。 */
async function run(src, { pref, reply = { ok: true, event: { _id: 'evt_1' } }, otherDevice = false, server }) {
  const store = new Map(), sent = [];
  const helpers = cut(src, '  const COIN_PREF_LABEL', '  // ⭐v6.599 報名表選牌組時') + src.slice(src.indexOf('  function readCoinPref('), src.indexOf('\n', src.indexOf('  function saveCoinPref(')));
  const line = src.split('\n').find((l) => l.includes('✅ 你已報名 ｜ 暱稱')), at = line.indexOf('先後攻：<b>{') + 8, expr = line.slice(at, line.indexOf('}</b>', at)), cond = line.match(/\{#if (ev\.myCoinPref[^}]*)\}/)?.[1] ?? 'true';
  const f = new Function('X', js(`const { localStorage, tApi, tCoinPref } = X; let tNickname = '甲', tProposeName = '賽', tDeckId = 'd', tError = '', tBusy = false, tProposeOpen = true, tProposeFormat = 'single', tProposeRally = 5; const allDecks = [{ id: 'd', name: 'D', entries: [{ count: 60 }] }], tDeckSubmitError = async () => '', tournLoadEvent = async () => {};
    ${helpers}\n${cut(src, '  async function tPropose() {', '  // v5.590 報到')}\nreturn { tPropose, show: (ev) => ((${cond}) ? ${expr} : null) };`));
  const x = f({ localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) }, tApi: async (p, b) => { sent.push(b); return reply; }, tCoinPref: pref });
  await x.tPropose(); if (otherDevice) store.clear();
  return { text: x.show({ _id: 'evt_1', ...(server ? { myCoinPref: server } : {}) }), sent: sent[0].coinPref, stored: store.size };
}
const main = async (src) => {
  for (const [pref, label] of [['first', '先攻'], ['second', '後攻'], ['random', '隨機']]) { const r = await run(src, { pref }); assert.equal(r.sent, pref, '送給伺服器的'); assert.equal(r.text, label, '報名資訊顯示的'); }
};
const other = async (src) => { assert.equal((await run(src, { pref: 'second', otherDevice: true })).text, null, '別台裝置報名的 ⇒ 不知道就不顯示，不可寫「隨機」'); assert.equal((await run(src, { pref: 'first', otherDevice: true, server: 'second' })).text, '後攻', '伺服器有回就以伺服器為準'); };

await t('A1 發起社群賽後，報名資訊顯示發起時選的先後攻', () => main(GAME));
await t('A2 這台裝置沒有紀錄 ⇒ 不顯示，不誤寫成隨機', () => other(GAME));
await t('A3 發起失敗、舊伺服器沒回賽事 ⇒ 不記錄、不出錯', async () => { assert.equal((await run(GAME, { pref: 'first', reply: { error: 'x' } })).stored, 0); assert.equal((await run(GAME, { pref: 'first', reply: { ok: true } })).stored, 0); });
/** 伺服器：發起端點與建局函式的原文實跑（假資料庫、假引擎）。 */
const server = async (src) => {
  const body = cut(src, "app.post('/api/tournament/propose'", "    // 玩家：退賽（僅報名階段）"), noop = async () => {};
  for (const pref of ['first', 'second', 'random']) {
    const regs = []; let h = null; const env = { app: { post: (p, f) => { h = f; }, locals: {} }, tournIdentity: async () => ({ uid: 'u1', email: 'a@x', verified: true }), tournRequireVerified: () => false, deckCount: () => 60, tournDeckIssue: () => null,
      TEVENTS: { findOne: async () => null, insertOne: noop }, TREGS: { insertOne: async (d) => { regs.push(d); } }, postSystemChat: noop, getBusyUids: async () => [], broadcastPush: noop, sendPushToUids: noop };
    new Function(...Object.keys(env), body)(...Object.values(env)); let out; const res = { status() { return this; }, json(b) { out = b; } };
    await h({ body: { deckEntries: [{ cardId: '1', count: 60 }], nickname: '甲', deckName: 'D', coinPref: pref, format: 'single-elim', rallyMin: 30 } }, res);
    assert.equal(out?.ok, true, JSON.stringify(out)); assert.equal(regs[0]?.coinPref, pref, '報名資料的先後攻'); assert.ok(out.event?._id, '要回賽事 id，畫面才記得住');
  }
  const mk = new Function('TENG', 'TPOOL', cut(src, '    function makeGame(decks, names, prefs) {', '    // ── v6.151 IDLE WARN BLOCK BEGIN') + '\nreturn makeGame;')({ createGame: (a, b, p, o) => [a.entries, b.entries, o.firstChoicePreferences] }, null);
  assert.deepEqual(mk(['A', 'B'], ['甲', '乙'], ['first', 'second']), ['A', 'B', ['first', 'second']], '牌組與先後攻的座位順序要一致');
  assert.equal(src.split("makeGame([reg1.deckEntries, reg2.deckEntries], [m.p1name, m.p2name], [reg1.coinPref || 'random', reg2.coinPref || 'random'])").length - 1, 2, '進場建局、管理員重賽都用報名資料');
};
await t('A4 伺服器實跑：發起者的先後攻照存，建局時座位順序正確', () => server(SRV));
await t('A5 兩張表單：送出途中鎖住先後攻與牌組選單（送出的與記下的才會一致），都寫明「輸的話由對手決定」', () => {
  // 會改到 tCoinPref 的控制項只有兩種：先後攻選單、牌組選單（帶入牌組設定）⇒ 送出途中都要鎖住
  // ⭐v6.755（Rule 40）：先後攻選單換成全站共用的 FirstPrefPicker；意圖不變：送出途中兩種控制項都要鎖住
  if (GAME.includes('<FirstPrefPicker')) {
    const p = GAME.match(/<FirstPrefPicker [^\n]*tCoinPref[^\n]*/g) ?? []; assert.equal(p.length, 2); for (const x of p) assert.ok(x.includes(' value={tCoinPref} disabled={tBusy} onpick={(v) => { tCoinPref = v; }} />'), x);
    const d = GAME.match(/<select\b[^\n]*bind:value=\{tDeckId\}[^\n]*pickMyDeck\([^\n]*/g) ?? []; assert.equal(d.length, 2);   // ⭐v6.778 改走共用的選牌組（裡面照樣帶入先後攻）
    // ⭐v6.779（Rule 40）：三個子分頁共用一個 DeckBar，送出中仍須同時鎖住兩種操作。
    assert.ok(/tApplyDeckCoinPref\(id\);/.test(GAME)); { const b = GAME.match(/<DeckBar deck=\{tDeckObj \?\? null\}[^\n]*/g) ?? []; assert.equal(b.length, 1); for (const x of b) assert.ok(x.includes('disabled={tBusy}') && x.includes('onpick={pickMyDeck}') && x.includes('pref={tCoinPref}'), x); } for (const x of d) assert.ok(/ disabled=\{tBusy\}>/.test(x), x.slice(0, 120));
    assert.equal((GAME.match(/tCoinPref = /g) ?? []).length, GAME.includes('<BattleTabs ') ? 5 : 4 /* ⭐v6.779 只留一個共用 DeckBar */, '改 tCoinPref 的地方多了 ⇒ 要確認送出途中不會走到'); assert.equal(GAME.split('輸的話由對手決定').length - 1 >= 2, true); return;
  }
  const tags = GAME.match(/<(select|input)\b[^\n]*(bind:value=\{tCoinPref\}|tApplyDeckCoinPref\()[^\n]*/g) ?? []; assert.equal(tags.length, 4); for (const x of tags) assert.ok(/ disabled=\{tBusy\}>/.test(x), x.slice(0, 120));
  assert.equal((GAME.match(/tCoinPref = /g) ?? []).length, 2, '改 tCoinPref 的地方多了 ⇒ 要確認送出途中不會走到');
  assert.equal(GAME.split('bind:value={tCoinPref} disabled={tBusy}>').length - 1, 2); assert.equal(GAME.split('bind:value={tCoinPref}').length - 1, 2); assert.equal(GAME.split('（贏得開場擲硬幣時，依此自動安排；輸的話由對手決定）').length - 1, 2);
});
await t('B1 HEAD-FAIL：v6.748 發起後顯示「隨機」', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6749 B1', '由 B2 突變涵蓋'); return; }
  const r = readBaseBlob(ROOT, BASE, FILE); assert.ok(r.ok); const old = norm(r.out); assert.equal((await run(old, { pref: 'second' })).text, '隨機'); await assert.rejects(main(old)); await assert.rejects(other(old));
});
await t('B2 突變都要翻紅', async () => {
  for (const [a, b, f] of [['if (r?.event?._id) saveCoinPref(r.event._id, tCoinPref); ', '', main], ["return localStorage.getItem(`ptcg_tourn_coinpref_${eventId}`); } catch { return null; }", "return localStorage.getItem(`ptcg_tourn_coinpref_${eventId}`) ?? 'random'; } catch { return null; }", other]]) { assert.equal(GAME.split(a).length - 1, 1, a); await assert.rejects(f(GAME.replace(a, () => b)), a); }
  for (const [a, b] of [["[prefs[0] || 'random', prefs[1] || 'random']", "[prefs[1] || 'random', prefs[0] || 'random']"], ['const fc = Array.isArray(prefs) ?', 'const fc = false ?'], ["const cp0 = String(b.coinPref || 'random');", "const cp0 = String(b.coinpref || 'random');"]]) { assert.equal(SRV.split(a).length - 1, 1, a); await assert.rejects(server(SRV.replace(a, () => b)), a); }
});
console.log(`\n=== v6.749：${pass} PASS / ${fail} FAIL ===`);
if (fail) process.exitCode = 1;
