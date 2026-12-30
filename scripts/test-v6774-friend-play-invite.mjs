#!/usr/bin/env node
// ⭐v6.774 好友觀戰、加入、邀請對戰、邀請觀戰（server v2.38）的伺服器端守衛：抽出貨碼的好友區塊＋邀請區塊，用假資料庫、真 Express 實跑。
//   A 名單 play 欄位（各狀態、白名單、私密房不洩漏）｜B 送邀請｜C 接受、取消、解除好友｜D 收件（大廳 /api/rooms、/api/tournament/event）｜E 備份自查｜F 前端純函式
// HEAD-FAIL：v6.773 沒有 v238 區塊 ⇒ A0 紅並結束。
import { readFileSync, writeFileSync, unlinkSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import express from 'express';
import { build } from 'esbuild';
import { readPatch, extractBlock, makeFakeDb, makeYield, asUser, fakeTournIdentity } from './lib/friends-harness-v6282.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SAP = readPatch(join(ROOT, 'oracle-admin/server_admin_patch.js'));
let pass = 0; const fails = [];
const chk = (n, c, x) => { if (c) { pass++; console.log('  ✅ ' + n); } else { fails.push(n); console.log('  ❌ ' + n + (x === undefined ? '' : '  ' + JSON.stringify(x).slice(0, 300))); } };
const done = () => { console.log(`══ v6.774 好友觀戰與邀請：${pass} PASS / ${fails.length} FAIL ══`); process.exit(fails.length ? 1 : 0); };
chk('A0 HEAD-FAIL 錨點：v238 好友區塊與備份自查都在', ['v238-friend-play', 'v238-friend-invite', 'v238-backup-check'].every((t) => SAP.includes('// >>> ' + t) && SAP.includes('// <<< ' + t)));
if (fails.length) done();

const FR = SAP.slice(SAP.indexOf('// >>> PTCG-FRIENDS-BLOCK-START'), SAP.indexOf('// <<< v208-friend-room-invite'));
const RC = extractBlock(SAP, '// >>> PTCG-ROOMS-COMBINED-BLOCK-START', '// <<< PTCG-ROOMS-COMBINED-BLOCK-END', 2000);
let skew = 0; const now0 = Date.now; Date.now = () => now0() + skew;
const U = {}; for (const k of 'abcdefghij') U[k] = { uid: 'fb' + k, email: k + '@x.com', name: '玩家' + k };
const L = Object.values(U);
const hash = new Function(SAP.slice(SAP.indexOf('    function _frHash('), SAP.indexOf('\n    }', SAP.indexOf('    function _frHash(')) + 6) + '\nreturn _frHash')();
const idOf = (x, y) => [U[x].email, U[y].email].sort().join('|'), fid = (x, y) => hash(idOf(x, y));
const row = (x, y, status = 'accepted', o = {}) => { const [a, b] = idOf(x, y).split('|'); return { _id: idOf(x, y), fid: fid(x, y), a, b, status, requester: a, blockedBy: null, nickA: 'n', nickB: 'n', addedVia: 'email', createdAt: 1, updatedAt: 1, ...o }; };
const seat = (k) => (k ? { uid: 'o-' + k, email: U[k].email, name: U[k].name } : { uid: null, email: null, name: null });
const room = (id, status, a, c, o = {}, w = []) => ({ _id: id, _version: 1, status, roomName: '房' + id, hostName: a ? U[a].name : '', createdAt: Date.now(), updatedAt: Date.now(), heartbeats: { 0: Date.now() }, seats: [seat(a), seat(c), ...Array.from({ length: 8 }, (_, i) => seat(w[i]))], ...o });
const IDX = { rooms: [{ status: 1, updatedAt: -1 }], tournamentRegistrations: [{ email: 1, registeredAt: -1, name: 1 }, { eventId: 1 }], tournamentEvents: [{ status: 1 }], tournamentMatches: [{ eventId: 1, status: 1 }] };

async function mk(rooms, o = {}) {
  const db = makeFakeDb({ tournamentConfig: [{ _id: 'friendsConfig', enabled: true, dm: true }], friendships: o.rows ?? L.slice(1).map((_, i) => row('a', 'bcdefghij'[i])), rooms,
    tournamentRegistrations: o.regs ?? [], tournamentEvents: o.events ?? [], tournamentMatches: o.matches ?? [], tournamentPushPrefs: o.prefs ?? [], tournamentPushSubs: o.subs ?? [] }, { indexes: o.noIdx ? {} : IDX });
  const app = express(); app.use(express.json()); app.locals._adminScanYield = makeYield(200);
  const pushes = [], con = { log() {}, warn() {}, error() {} };
  app.get('/api/tournament/event', (q, s) => s.json({ events: [], serverNow: 1 }));
  app.get('/api/tournament/event-bad', (q, s) => s.json({ ok: 1 }));
  app.get('/api/rooms', (q, s) => s.json({ rooms: [], core: 1 }));
  const st0 = app._router.stack; const ev = st0.splice(st0.findIndex((l) => l.route?.path === '/api/tournament/event'), 2);   // 正式主機：好友中介層註冊在前、這些端點在後
  await new Function('app', 'db', 'console', 'return (async()=>{' + RC + '\n})()')(app, db, con);
  const X = await new Function('app', 'db', 'tournIdentity', 'isTournAdmin', 'TADMIN', 'console', 'ptcgPushTo', 'return (async()=>{' + FR + '\nreturn { keyFor: _frRinvKeyFor, map: _frRinv };})()')(app, db, fakeTournIdentity, () => false,
    { apps: [1], auth: () => ({ getUserByEmail: async (e) => { const u = L.find((x) => x.email === e); if (!u) throw new Error('nf'); return { uid: u.uid }; } }) }, con, async (u, p) => { if (db._store.get('tournamentPushSubs')?.size && [...db._store.get('tournamentPushSubs').values()].some((x) => u.includes(x.uid))) pushes.push([u, p]); return 1; });
  app._router.stack.push(...ev);
  const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  const base = 'http://127.0.0.1:' + srv.address().port;
  const req = async (m, p, who, body) => { const r = await fetch(base + p, { method: m, headers: { 'content-type': 'application/json', ...(who ? asUserHdr(who) : {}) }, body: body ? JSON.stringify(body) : undefined }); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch { /* 204 */ } return { s: r.status, b: j, t }; };
  return { db, X, pushes, req, R: db._store.get('rooms'), close: () => srv.close(),
    inv: (who, to, code, kind, v = 2) => req('POST', '/api/friends/room-invite', who, { fid: fid(who, to), roomId: code, ...(v ? { v, kind } : {}) }),
    acc: (who, id, as) => req('POST', '/api/friends/invite-accept', who, { id, ...(as ? { as } : {}) }),
    list: async (who = 'a') => { const r = await req('GET', '/api/friends/list', who); return Object.assign(r, { of: (k) => r.b.friends.find((f) => f.fid === fid(who, k)) }); } };
}
// 測試身分：名字含中文 ⇒ 標頭改用 encodeURIComponent 不行（harness 直接 JSON.parse）⇒ 名字用 ASCII
const asUserHdr = (k) => asUser({ uid: U[k].uid, email: U[k].email, name: 'N' + k });

console.log('A 名單：每位好友可以怎麼按');
{
  const old = Date.now() - 11 * 60000;
  const S = await mk([room('JOIN', 'lobby', 'b'), room('WATC', 'playing', 'c', null, {}), room('PRIV', 'playing', null, 'd', { visible: false, hostName: 'H' }), room('PWAI', 'lobby', 'e', null, { visible: false }),
    room('NOWA', 'playing', 'f', null, { spectatorsAllowed: false }), room('AUTO', 'lobby', 'g', null, { autoMatch: true }), room('DEAD', 'lobby', 'h', null, { createdAt: old })],
  { events: [{ _id: 'E1', status: 'running' }, { _id: 'E2', status: 'running' }], matches: [{ _id: 'm', eventId: 'E1', status: 'playing', p1uid: 'fbi', p2uid: 'zz', roomId: 'T1' }],
    regs: [{ _id: 'E2__fbi', eventId: 'E2', uid: 'fbi', email: 'i@x.com' }, { _id: 'E1__fbi', eventId: 'E1', uid: 'fbi', email: 'i@x.com' }] });
  const r = await S.list(); const p = (k) => r.of(k).play;
  chk('A1 公開等待房 ⇒ 加入（房號、房名、房主）', JSON.stringify(p('b')) === JSON.stringify({ k: 'join', room: 'JOIN', name: '房JOIN', host: '玩家b', made: S.R.get('JOIN').createdAt }), p('b'));
  chk('A2 公開對戰中 ⇒ 觀戰', p('c').k === 'watch' && p('c').room === 'WATC' && !p('c').priv, p('c'));
  chk('A3 私密房對戰中（好友坐第二位）⇒ 觀戰、標私密、不給房名', p('d').k === 'watch' && p('d').priv === 1 && p('d').room === 'PRIV' && !('name' in p('d')), p('d'));
  chk('A4 私密房還在等人 ⇒ wait，play 與舊欄位 roomId 都不給房號', JSON.stringify(p('e')) === '{"k":"wait"}' && r.of('e').roomId === null && !r.t.includes('PWAI'), r.of('e'));
  S.R.set('PWAI', { ...S.R.get('PWAI'), createdAt: old }); S.R.set('PRIV', { ...S.R.get('PRIV'), spectatorsAllowed: false }); skew += 5100;
  const r3 = await S.list(); chk('A4b 私密房開太久、私密房對戰中關觀戰、自動配對等待房 ⇒ 一樣不給房號', !/PWAI|PRIV|AUTO/.test(r3.t), r3.t.match(/PWAI|PRIV|AUTO/));
  S.R.set('PWAI', { ...S.R.get('PWAI'), createdAt: Date.now(), heartbeats: { 0: old } }); skew += 5100; chk('A4c 房主心跳過期 ⇒ 不給房號', !/PWAI/.test((await S.list()).t));
  chk('A5 關觀戰、自動配對未開打 ⇒ busy 而且沒有房號', JSON.stringify([p('f'), p('g')]) === '[{"k":"busy"},{"k":"busy"}]', [p('f'), p('g')]);
  chk('A6 開太久的等待房視同沒在房間 ⇒ free', p('h').k === 'free', p('h'));
  chk('A7 錦標賽：用「賽事＋uid」對到房號（同時報兩場也不會配錯），文案不帶對手', JSON.stringify(p('i')) === '{"k":"twatch","room":"T1"}', p('i'));
  chk('A8 沒在打 ⇒ free；回應沒有任何 email、對手 uid', p('j').k === 'free' && !/@x\.com/.test(r.t) && !r.t.includes('"zz"'));
  S.db._log.length = 0; skew += 5100; await S.list();
  chk('A9 每 5 秒最多一次房間查詢、沒有 gameState', S.db._log.filter((l) => l.name === 'rooms' && l.op === 'find').length === 1 && !('gameState' in S.db._log.find((l) => l.name === 'rooms' && l.op === 'find').opt.projection));
  S.close();
  const N = await mk([], { noIdx: true }); chk('A10 索引沒有就緒 ⇒ unknown（畫面仍可邀請，按下時再查）', (await N.list()).of('b').play.k === 'unknown'); N.close();
  const M = await mk([room('MINE', 'lobby', 'a', 'b')]); chk('A11 跟我同一間 ⇒ busy，不給加入', (await M.list()).of('b').play.k === 'busy'); M.close();
  const W = await mk([room('FULL', 'playing', 'b', null, {}, 'cdefghij'.split(''))]); chk('A12 觀戰位 8 位坐滿 ⇒ busy', (await W.list()).of('b').play.k === 'busy'); W.close();
}

console.log('B 送邀請');
{
  const S = await mk([room('RM01', 'lobby', 'a', null, { visible: false }), room('PL01', 'playing', 'a', 'j'), room('BUSY', 'playing', 'c')], { rows: [...'bcdefg'].map((k) => row('a', k)).concat([row('a', 'h', 'blocked', { blockedBy: 'h@x.com' }), row('a', 'i', 'pending'), row('a', 'j')]), subs: [{ _id: 's', uid: 'fbb' }, { _id: 't', uid: 'fbd' }], prefs: [{ _id: 'fbd', friendInvite: false }] });
  const idle = () => new Promise((ok) => setTimeout(ok, 30));   // 推播在回應之後才送
  const go = async (...x) => { skew += 3100; return S.inv(...x); };
  const r = await go('a', 'b', 'RM01');
  chk('B1 對戰邀請：180 秒、有 ID、推播一次（只帶種類與 ID，不帶房號）', r.s === 200 && r.b.ttlSec === 180 && !('reach' in r.b) && (await idle(), S.pushes.length === 1) && S.pushes[0][0][0] === 'fbb' && S.pushes[0][1].kind === 'friend-invite' && S.pushes[0][1].id === r.b.id && !JSON.stringify(S.pushes).includes('RM01'), r.b);
  const bz = await go('a', 'c', 'RM01'); await idle();
  chk('B2 對方正在真人對戰 ⇒ 回應與一般好友相同（v6.775 不說明對方的狀況；要不要推播見 test-v6777）', bz.s === 200 && Object.keys(bz.b).sort().join() === Object.keys(r.b).sort().join() && S.pushes.length === 1, bz.b);
  const d = await go('a', 'd', 'RM01'), h = await go('a', 'h', 'RM01');
  await idle(); chk('B3 對方關掉通知 ⇒ 仍成立但不推播；被封鎖 ⇒ 回應長得完全一樣、什麼都不放', d.s === 200 && h.s === 200 && JSON.stringify(Object.keys(d.b).sort()) === JSON.stringify(Object.keys(h.b).sort()) && !(await S.X.map.get(await S.X.keyFor('fbh'))) && S.pushes.length === 1, [d.b, h.b]);
  const h2 = [(skew += 3100, await S.inv('a', 'h', 'RM01')), (skew += 10100, await S.inv('a', 'h', 'NOPE')), (skew += 3100, await S.inv('a', 'h', 'PL01'))].map((x) => x.s + (x.b.code ?? ''));
  const d2 = [(skew += 10100, await S.inv('a', 'd', 'RM01'), skew += 3100, await S.inv('a', 'd', 'RM01')), (skew += 10100, await S.inv('a', 'd', 'NOPE')), (skew += 3100, await S.inv('a', 'd', 'PL01'))].map((x) => x.s + (x.b.code ?? ''));
  chk('B3b 被封鎖的人連續邀請、用不存在的房號、用對戰中的房 ⇒ 錯誤與一般好友相同，分辨不出來', JSON.stringify(h2) === JSON.stringify(d2) && h2[0].startsWith('429'), [h2, d2]);
  { const n4 = [await go('a', 'i', 'RM01'), (skew += 3100, await S.req('POST', '/api/friends/room-invite', 'a', { fid: 'abcdef0123456789', roomId: 'RM01', v: 2, kind: 'duel' }))]; chk('B4 不是好友（待確認、已解除、查無此人）⇒ 與被封鎖完全相同，什麼都不放', n4.every((x) => x.s === 200 && Object.keys(x.b).sort().join() === Object.keys(h.b).sort().join()) && !(await S.X.map.get(await S.X.keyFor('fbi'))), n4.map((x) => x.b)); }
  skew += 3100; const two = await Promise.all([S.inv('a', 'e', 'RM01'), S.inv('a', 'f', 'RM01')]);
  chk('B5 同一瞬間連按兩下 ⇒ 只有一筆成立', two.map((x) => x.s).sort().join() === '200,429', two.map((x) => x.s));
  chk('B6 對戰中不能邀請對戰，但可以邀請觀戰', (await go('a', 'g', 'PL01')).b.code === 'friends-rinv-not-lobby' && (skew += 10100, (await S.inv('a', 'g', 'PL01', 'watch')).s === 200));
  S.R.get('PL01').spectatorsAllowed = false; chk('B7 房主關掉觀戰 ⇒ 不能邀請觀戰', (await (skew += 10100, S.inv('a', 'g', 'PL01', 'watch'))).b.code === 'friends-rinv-no-watch');
  S.R.get('PL01').spectatorsAllowed = true; S.R.get('PL01').seats[2] = seat('g'); chk('B8 對方已在觀戰位 ⇒ 已經在房間裡', (await (skew += 10100, S.inv('a', 'g', 'PL01', 'watch'))).b.code === 'friends-rinv-already-in');
  S.close();
  const M = await mk([room('RM01', 'lobby', 'a'), room('RM02', 'lobby', 'b')]);
  await M.inv('a', 'b', 'RM01'); const x = await M.inv('b', 'a', 'RM02');
  chk('B9 兩人互邀 ⇒ 後按的人收到 mutual，不成立第二筆', x.s === 409 && x.b.code === 'friends-rinv-mutual' && [...M.X.map.values()].flat().length === 1 && x.b.id === [...M.X.map.values()].flat()[0].id, x.b); M.close();
  const Q = await mk(['a', 'c', 'd', 'e', 'f'].map((k) => room('Q' + k.toUpperCase() + '01', 'lobby', k)), { rows: [...'acdef'].map((k) => row(k, 'b')) }); const rs = []; for (const [k, v] of [['a', 2], ['c', 2], ['d', 2], ['e', 2], ['f', 0]]) rs.push((await Q.inv(k, 'b', 'Q' + k.toUpperCase() + '01', 'duel', v)).b.code ?? 'ok');
  chk('B10 一個人同時最多 3 筆：第 4 筆不放進去、不擠掉前面的，也不說明原因', rs.join() === 'ok,ok,ok,ok,ok' && [...Q.X.map.values()].flat().length === 3, rs); Q.close();
}

console.log('C 接受、取消、解除好友');
{
  const S = await mk([room('RM01', 'lobby', 'a', null, { visible: false }), room('PL01', 'playing', 'a', 'j')]);
  const go = async (...x) => { skew += 10100; return (await S.inv(...x)).b.id; };
  let id = await go('a', 'b', 'RM01');
  chk('C1 別人拿到 ID 也不能接受', (await S.acc('c', id)).b.code === 'friends-rinv-expired');
  const a1 = await S.acc('b', id), a2 = await S.acc('b', id);
  chk('C2 接受 ⇒ 房號、坐對戰位；重複按結果相同', a1.b.roomId === 'RM01' && a1.b.as === 'player' && a1.t === a2.t, a1.b);
  id = await go('a', 'c', 'RM01'); skew += 180000; chk('C3 剛好 180 秒 ⇒ 失效', (await S.acc('c', id)).s === 409);
  id = await go('a', 'c', 'RM01'); skew += 179000; chk('C3b 正對照：179 秒仍有效', (await S.acc('c', id)).s === 200);
  id = await go('a', 'd', 'RM01'); await S.req('POST', '/api/friends/invite-cancel', 'c', { id }); chk('C4 別人不能取消我的邀請', [...S.X.map.values()].flat().some((e) => e.id === id));
  await S.req('POST', '/api/friends/invite-cancel', 'a', { id }); chk('C5 取消後不能接受', (await S.acc('d', id)).s === 409);
  id = await go('a', 'd', 'RM01'); S.R.get('RM01').seats[1] = seat('e'); let r = await S.acc('d', id);
  chk('C6 對戰位滿了 ⇒ full，不會自動變觀戰', r.s === 409 && r.b.code === 'friends-rinv-full' && r.b.canWatch === true, r.b);
  r = await S.acc('d', id, 'watch'); chk('C7 再按改成觀戰 ⇒ 坐觀戰位', r.b.as === 'watch' && r.b.roomId === 'RM01', r.b); S.R.get('RM01').seats[1] = seat();
  id = await go('a', 'e', 'RM01'); const keep = S.R.get('RM01'); S.R.set('RM01', { ...keep, createdAt: 5 }); chk('C8 同房號但已經換了一間 ⇒ 失效', (await S.acc('e', id)).s === 409); S.R.set('RM01', keep);
  id = await go('a', 'f', 'RM01'); await S.req('POST', '/api/friends/block', 'f', { fid: fid('a', 'f') }); chk('C9 封鎖 ⇒ 邀請一起失效', ![...S.X.map.values()].flat().some((e) => e.id === id) && (await S.acc('f', id)).s === 409);
  id = await go('a', 'g', 'RM01'); await S.req('POST', '/api/friends/remove', 'g', { fid: fid('a', 'g') }); chk('C10 解除好友 ⇒ 邀請一起失效', (await S.acc('g', id)).s === 409);
  id = await go('a', 'h', 'PL01', 'watch'); r = await S.acc('h', id); chk('C11 觀戰邀請 ⇒ 一定坐觀戰位', r.b.as === 'watch', r.b);
  id = await go('a', 'i', 'PL01', 'watch'); S.R.get('PL01').status = 'ended'; chk('C12 對戰結束 ⇒ 觀戰邀請失效', (await S.acc('i', id)).s === 409); S.close();
}

console.log('D 收件');
{
  const S = await mk([room('RM01', 'lobby', 'a'), room('PL01', 'playing', 'a', 'j')]);
  const key = await S.X.keyFor('fbb'), kc = await S.X.keyFor('fbc'), ev = '/api/tournament/event';
  const base = (await S.req('GET', ev)).t, n0 = S.db._log.length;
  chk('D1 沒有任何邀請 ⇒ /event 逐字相同、不查資料庫', (await S.req('GET', ev + '?iv=' + key + '&ic=2', 'b')).t === base && S.db._log.length === n0);
  await S.inv('a', 'b', 'RM01'); const n1 = S.db._log.length;
  const e = await S.req('GET', ev + '?iv=' + key + '&ic=3', 'b');   // ⭐v6.776 不需要房號改用 ic=3 表示
  chk('D2 有邀請 ⇒ /event 帶 inv（白名單欄位、沒有 email），不查資料庫', e.b.inv?.length === 1 && Object.keys(e.b.inv[0]).sort().join() === 'fid,from,host,id,kind,room,ttl' && !/@/.test(e.t) && S.db._log.length === n1, e.b);
  chk('D3 別人的收件碼、沒帶收件碼、拿到別人的收件碼但登入的不是本人 ⇒ 逐字相同', (await S.req('GET', ev + '?iv=' + kc, 'b')).t === base && (await S.req('GET', ev + '?iv=' + key, 'c')).t === base && (await S.req('GET', ev)).t === base);
  const lob = (k, x = '') => S.req('GET', '/api/rooms?status=lobby%2Cplaying&iv=' + k + x, 'b');   // 大廳輪詢一定帶登入標頭
  chk('D4 大廳：對戰邀請新舊網頁都收得到', (await lob(key, '&ic=2')).b.inv?.length === 1 && (await lob(key)).b.inv?.length === 1);
  await S.acc('b', e.b.inv[0].id); chk('D5 接受後其他分頁不再顯示', !(await S.req('GET', ev + '?iv=' + key + '&ic=2', 'b')).b.inv && !(await lob(key, '&ic=2')).b.inv);
  skew += 10100; await S.inv('a', 'c', 'PL01', 'watch');
  chk('D6 觀戰邀請：舊網頁（沒帶 ic=2）看不到，新網頁看得到', !(await lob(kc)).b.inv && (await lob(kc, '&ic=2')).b.inv?.[0].kind === 'watch'); S.close();
}

console.log('E 每週備份自查');
{
  let sendFail = false; const blk = extractBlock(SAP, '// >>> v238-backup-check', '// <<< v238-backup-check', 500), al = [], f = join(mkdtempSync(join(tmpdir(), 'bk-')), 's.json');
  const run = new Function('ptcgAdminAlert', 'console', blk.replaceAll("import('node:fs/promises')", 'globalThis.__fsp') + '\nreturn ptcgBackupCheck;')(async (k, t) => { al.push(t); return !sendFail; }, { warn() {} });
  globalThis.__fsp = await import('node:fs/promises'); const put = (x) => writeFileSync(f, typeof x === 'string' ? x : JSON.stringify(x)), D = 86400000, fix = now0(); Date.now = () => fix;
  await run(f + 'x'); put('{bad'); await run(f); put({ ok: 'yes', at: fix }); await run(f); chk('E1 檔案不存在、格式錯 ⇒ 不通知', al.length === 0, al);
  put({ ok: true, at: fix - 8 * D }); await run(f); chk('E2 正常、剛好 8 天 ⇒ 不通知', al.length === 0, al);
  put({ ok: true, at: fix - 8 * D - 1 }); sendFail = true; await run(f); sendFail = false; await run(f); await run(f); chk('E3 超過 8 天 ⇒ 送失敗會再試，送成功後不重複', al.length === 2, al); al.length = 1;
  put({ ok: false, at: fix, msg: 'x' }); await run(f); await run(f); chk('E4 失敗 ⇒ 通知一次', al.length === 2, al);
  put({ ok: false, at: fix + 1 }); await run(f); chk('E5 下一次又失敗 ⇒ 再通知', al.length === 3, al);
  Date.now = () => fix + 9 * D; await run(f); chk('E6 同一筆失敗過了 8 天 ⇒ 不再通知第二次', al.length === 3, al); Date.now = () => fix;
  put('x'.repeat(5000)); await run(f); chk('E7 檔案太大 ⇒ 不讀、不通知', al.length === 3, al);
}

console.log('F 前端純函式');
{
  const E = join(ROOT, '.v6774-e.ts'), S = join(ROOT, '.v6774-s.js'), O = join(ROOT, '.v6774-o.mjs'); process.on('exit', () => { for (const p of [E, S, O]) try { unlinkSync(p); } catch { /* noop */ } });
  writeFileSync(E, "export * from './src/lib/friends/room-invite'; export { friendPlayButton } from './src/lib/friends/friend-rooms';"); writeFileSync(S, 'export const base="";');
  await build({ entryPoints: [E], outfile: O, bundle: true, format: 'esm', platform: 'node', logLevel: 'error' }); const C = await import(pathToFileURL(O).href);
  const K = 'a'.repeat(24), I = (o = {}) => ({ id: 'abcd1', roomId: 'RM01', from: 'x', ttl: 170000, kind: 'watch', room: 'r', host: 'h', ...o }); let cur = [];
  C.setRoomInviteProbe(K); C.subscribeRoomInvites((l) => { cur = l; });
  C.ingestEventInvites([I()], C.inviteTicket()); chk('F1 /event 收到邀請；剩餘時間不再被夾到 60 秒', cur.length === 1 && cur[0].kind === 'watch' && cur[0].expAt - Date.now() > 100000, cur);
  { const t = C.inviteTicket(); C.ingestRoomInvites([I()], Date.now(), C.inviteTicket()); C.ingestEventInvites([], t); chk('F2 比較早送出的那一發晚回來 ⇒ 不會清掉較新的邀請', cur.length === 1); }
  C.ingestEventInvites([I({ id: 'zzzz9' })], { ...C.inviteTicket(), q: '&iv=' + 'b'.repeat(24) + '&ic=2' }); chk('F3 換帳號前送出的回應 ⇒ 整份丟掉', cur[0].id === 'abcd1');
  C.ingestRoomInvites([I({ id: 'zzzz8' })], Date.now(), '&iv=' + 'b'.repeat(24) + '&ic=2'); chk('F3b 大廳那條也一樣', cur[0].id === 'abcd1');
  chk('F4 沒有房間列表也能跳（自帶房主）；舊伺服器沒帶房主 ⇒ 不跳', !!C.pickRoomInvite(cur, [], new Set(), Date.now(), 'u') && !C.pickRoomInvite([{ ...cur[0], host: '' }], [], new Set(), Date.now(), 'u'));
  const b = (k, o = {}) => C.friendPlayButton({ k, ...o });
  const full = [{ roomId: 'R1', status: 'lobby', seats: [{ uid: 'p' }, { uid: 'q' }] }], du = [{ ...cur[0], kind: 'duel' }];
  chk('F4b 對戰位坐滿 ⇒ 新伺服器的邀請仍顯示（按了會問觀戰）；舊伺服器照舊收起', !!C.pickRoomInvite(du, full, new Set(), Date.now(), 'u') && !C.pickRoomInvite([{ ...du[0], host: '' }], full, new Set(), Date.now(), 'u'));
  chk('F5 按鈕：join／watch／twatch／free／unknown 可按，wait／busy 停用，舊伺服器 ⇒ null', ['join', 'watch', 'twatch', 'free', 'unknown', 'wait', 'busy'].map((k) => b(k).act).join() === 'join,watch,twatch,duel,duel,,' && C.friendPlayButton(undefined) === null);
  chk('F6 私密房第二行有 🔒 與房主，不寫房名', b('watch', { priv: true, host: '甲', name: 'X' }).note === '🔒 私密房對戰中（房主：甲）');
}

{
  const PG = readFileSync(join(ROOT, 'src/routes/game/+page.svelte'), 'utf8').replace(/\r\n/g, '\n');
  chk('F7 版本更新視窗在錦標賽頁也畫得出來（接受邀請前會先檢查版本）', /\n\{#if casualVerModalKey\}\n/.test(PG));
  chk('F8 互邀 ⇒ 把對方那一筆從「先不要」名單拿掉', /inviteDismissed = new Map\(\[\.\.\.inviteDismissed\]\.filter\(\(x\) => x\[0\] !== mutual\)\)/.test(PG));
}

console.log('G 進房、關房、推播點擊、換頁目的（正式程式打包後實跑）');
{
  const files = []; const tmp = (n) => { const p = join(ROOT, '.v6774-' + n); files.push(p); return p; }; process.on('exit', () => { for (const p of files) try { unlinkSync(p); } catch { /* noop */ } });
  const src = (p) => readFileSync(join(ROOT, p), 'utf8');
  // 替身：把某個模組換成「需要的名字都有」的假模組
  const stub = (names, over = '') => names.map((n) => `export const ${n} = globalThis.__st['${n}'] ?? (() => {});`).join('\n') + over;
  const names = (code, from) => { const m = [...code.matchAll(/import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*'([^']+)'/g)].filter((x) => x[2] === from && !/import\s+type/.test(x[0])); return m.flatMap((x) => x[1].replace(/\/\/[^\n]*/g, '').split(',').map((s) => s.trim()).filter((s) => s && !s.startsWith('type ')).map((s) => s.split(/\s+as\s+/)[0])); };
  const bundle = async (entry, mocks, o, define = {}) => { const e = tmp(o); await build({ entryPoints: [join(ROOT, entry)], outfile: e, bundle: true, format: 'esm', platform: 'node', logLevel: 'error', define, plugins: [{ name: 'm', setup(b) { b.onResolve({ filter: /.*/ }, (a) => (a.path in mocks ? { path: a.path, namespace: 'mk' } : a.path.startsWith('$lib/') ? { path: join(ROOT, 'src/lib', a.path.slice(5)) + (/\.\w+$/.test(a.path) ? '' : '.ts') } : null)); b.onLoad({ filter: /.*/, namespace: 'mk' }, (a) => ({ contents: mocks[a.path] })); } }] }); return import(pathToFileURL(e).href); };

  const RO = src('src/lib/game/room-oracle.ts'); let doc = null;
  globalThis.__st = { OracleRoomIdentityChanged: class extends Error {}, oracleCurrentUid: () => 'me', oracleAuth: async () => ({ uid: 'me', token: 't' }), withRoomEntryUid: (f) => f('me'), oracleGetRoom: async () => JSON.parse(JSON.stringify(doc)),
    oracleUpsertRoomDelta: async (c, d) => { doc = { ...d, _version: doc._version + 1 }; return { ok: true, room: doc }; }, oracleUpsertRoom: async (c, d) => { doc = { ...d, _version: doc._version + 1 }; return { ok: true, room: doc }; }, auth: { currentUser: { email: 'me@x.com' } } };
  const M = await bundle('src/lib/game/room-oracle.ts', { './oracle-client': stub([...new Set(names(RO, './oracle-client'))]), '$lib/firebase': 'export const auth = globalThis.__st.auth; export const db = {};', 'firebase/auth': 'export const onAuthStateChanged = () => () => {}, signInAnonymously = () => {};', 'firebase/firestore': stub(['doc', 'getDoc', 'setDoc', 'updateDoc', 'onSnapshot', 'runTransaction', 'serverTimestamp', 'collection', 'query', 'where', 'orderBy', 'limit', 'getDocs', 'addDoc', 'deleteDoc', 'Timestamp', 'getFirestore', 'increment', 'deleteField']) }, 'g1.mjs').catch((e) => { chk('G0 room-oracle 打包', false, e.message); return null; });
  if (M) {
    const s = (u) => ({ uid: u ?? null, email: null, name: u ?? null, deckEntries: null, ready: false }), R = (st, us, o = {}) => ({ status: st, schemaVersion: 2, _version: 1, createdAt: 1, hostUid: us[0] ?? null, roomName: 'r', seats: Array.from({ length: 10 }, (_, i) => s(us[i])), ...o });
    const at = () => doc.seats.findIndex((x) => x.uid === 'me'), J = async (...a) => { try { await M.joinRoom('AB12', 'n', ...a); return at(); } catch (e) { return e.message; } };
    doc = R('lobby', ['a']); chk('G1 等待中有空的對戰位，指定觀戰 ⇒ 仍坐第一個觀戰位', (await J('watch')) === 2);
    doc = R('lobby', ['a', 'b']); chk('G2 對戰位滿、指定對戰 ⇒ 說滿了，不會坐到觀戰位', (await J('player')) === M.SEAT_FULL_MSG && at() === -1);
    doc = R('lobby', ['a', 'b']); chk('G3 正對照：沒指定 ⇒ 照舊坐觀戰位', (await J()) === 2);
    doc = R('lobby', ['a'], { spectatorsAllowed: false }); chk('G4 等待中的房關掉觀戰 ⇒ 不能坐觀戰位', /沒有開放觀戰/.test(await J('watch')));
    doc = R('lobby', ['me']); chk('G5 沒有人來 ⇒ 關房（座位還回去）', (await M.closeRoomIfAlone('AB12')) === true && at() === -1);
    doc = R('lobby', ['me', 'x']); const k1 = await M.closeRoomIfAlone('AB12'); doc = { ...doc }; const a1 = at(); doc = R('lobby', ['me', null, null, 'w']); const k2 = await M.closeRoomIfAlone('AB12');
    chk('G6 對手或觀戰者剛好進來 ⇒ 不關', k1 === false && a1 === 0 && k2 === false && at() === 0);
    doc = R('playing', ['me']); chk('G7 已經開打 ⇒ 不關', (await M.closeRoomIfAlone('AB12')) === false && at() === 0);
  }

  // Service Worker：推播與點擊
  const ls = {}, nav = [], posted = [], opened = [], shown = []; let cs = [];
  const cl = (u) => ({ url: u, focus: async () => {}, navigate: async (x) => { nav.push(x); return {}; }, postMessage: (m) => posted.push(m.url) });
  globalThis.self = { addEventListener: (t, f) => { ls[t] = f; }, registration: { scope: 'https://s.com/', showNotification: async (t, o) => { shown.push(o); } }, clients: { matchAll: async () => cs, openWindow: async (u) => { opened.push(u); } }, location: { origin: 'https://s.com' } };
  await bundle('src/service-worker.ts', { '$service-worker': 'export const build = [], files = [], prerendered = [], version = "x", base = "";' }, 'g2.mjs').catch((e) => chk('G8 service-worker 打包', false, e.message));
  const fire = async (t, ev) => { let p; ls[t]({ ...ev, waitUntil: (x) => { p = x; } }); await p; };
  const click = async (data, urls) => { nav.length = posted.length = opened.length = 0; cs = urls.map(cl); await fire('notificationclick', { notification: { close() {}, data } }); return [nav[0] ?? '', posted[0] ?? '', opened[0] ?? ''].join('|'); };
  await fire('push', { data: { json: () => ({ title: 't', kind: 'friend-invite', id: 'abc123' }) } }); await fire('push', { data: { json: () => ({ title: 't', kind: 'friend-invite', id: '../x' }) } }); await fire('push', { data: { json: () => ({ title: 't' }) } });
  chk('G8 推播：好友邀請才記 ID，格式不對與一般通知都不記', shown[0]?.data?.finv === 'abc123' && !shown[1]?.data && !shown[2]?.data, shown);
  const FU = 'https://s.com/game?finv=abc123', inv = { finv: 'abc123' };
  const g9 = [await click(inv, []), await click(inv, ['https://s.com/decks']), await click(inv, ['https://s.com/decks', 'https://s.com/game']), await click(inv, ['https://s.com/tournament'])];
  chk('G9 點好友邀請：網站沒開、只開著別的頁面 ⇒ 另開視窗（不蓋掉沒存的內容）；有對戰頁或錦標賽頁 ⇒ 只送訊息給它', JSON.stringify(g9) === JSON.stringify(['||' + FU, '||' + FU, '|' + FU + '|', '|' + FU + '|']), g9);
  chk('G10 一般賽事通知照舊開錦標賽頁', (await click(undefined, [])) === '||https://s.com/tournament' && (await click(undefined, ['https://s.com/decks'])) === '|https://s.com/tournament|');
  delete globalThis.self;

  const P = await bundle('src/lib/friends/friend-go.ts', { 'svelte/store': 'export const get = () => ({});', '$app/paths': 'export const base = "";', '$app/navigation': 'export const goto = async () => {};', '$lib/firebase': 'export const auth = {};', '$lib/account/account-store': 'export const accountPage = {}, accountPanel = { set() {} };', '$lib/casual-match/match-hub-live': 'export const matchView = {};' }, 'g3.mjs').catch((e) => { chk('G11 friend-go 打包', false, e.message); return null; });
  if (P) { const T = 1e12, j = (g, o = {}) => JSON.stringify({ g, uid: 'u1', at: T, ...o }), ok = { act: 'watch', room: 'AB12' };
    chk('G11 換頁目的：同帳號 60 秒內有效；過期、換帳號、壞格式 ⇒ 不做', !!P.parseFriendGo(j(ok), 'u1', T + 59000) && ![P.parseFriendGo(j(ok), 'u1', T + 61000), P.parseFriendGo(j(ok), 'u2', T), P.parseFriendGo(j({ act: 'x', room: 'AB12' }), 'u1', T), P.parseFriendGo(j({ act: 'duel', fid: '<>' }), 'u1', T), P.parseFriendGo('{', 'u1', T), P.parseFriendGo(null, 'u1', T)].some(Boolean)); }
  const RP = src('src/lib/friends/RoomInvitePrompt.svelte');
  chk('G12 確認畫面只在換了一筆邀請時重設（pick 每秒都是新物件）', /const inviteId = \$derived\(pick\.invite\.id\);/.test(RP) && /\$effect\(\(\) => \{ void inviteId; asking = false; \}\);/.test(RP));

  // 畫面行為（站長 2026-12-29：邀請一律在上方、設定裡有標題的下拉、整個設定視窗一起捲）
  const GP = src('src/routes/game/+page.svelte'), RF = src('src/lib/friends/RoomInviteFriends.svelte');
  const rule = (s, sel) => { const css = s.slice(s.lastIndexOf('<' + 'style')), i = css.indexOf('\n  ' + sel + ' {'); return i < 0 ? '' : css.slice(i, css.indexOf('}', i)); };
  const det = (GP.match(/<details class="settings-section" bind:open=\{friendInviteOpen\}>[\s\S]*?<\/details>/) || [''])[0];
  chk('G13 設定裡的邀請觀戰：展開才掛名單（才讀好友），預設收合、關掉設定就收回', /<\/summary>\s*\{#if friendInviteOpen\}\s*<RoomInviteFriends [^\n]*\bbattle [^\n]*\/>\s*\{\/if\}\s*<\/details>$/.test(det)
    && (GP.match(/<RoomInviteFriends [^\n]*\bbattle /g) || []).length === 1 && /let friendInviteOpen = \$state\(false\);/.test(GP) && /\$effect\(\(\) => \{ if \(!showSettingsModal\) friendInviteOpen = false; \}\);/.test(GP));
  chk('G14 設定裡的名單沒有自己的捲動層；房間裡的照舊自己捲', /max-height: none; overflow: visible;/.test(rule(RF, '.battle .rif-list')) && /overflow-y: auto/.test(rule(RF, '.rif-list')));
  chk('G15 邀請小視窗在上方、後面按得到、自己按得到', /align-items: flex-start/.test(rule(RP, '.rip-backdrop')) && /pointer-events: none/.test(rule(RP, '.rip-backdrop')) && /pointer-events: auto/.test(rule(RP, '.rip-card')) && !/background/.test(rule(RP, '.rip-backdrop')));
  const act = GP.split('\n').filter((l) => /onclick=\{(createFromHub|startLocal|\(\) => (joinFromHub|cmGo)\(|\(\) => \{ mode = 'online'; void handleReturnToOldRoom\()/.test(l));
  chk('G16 接受邀請還在處理時，大廳的建房／加入／觀戰不能按', act.length >= 5 && act.every((l) => l.includes('hubLocked')) && /const hubLocked = \$derived\(replayLoading \|\| onlineLoading \|\| localStarting \|\| friendBusy \|\| cmBusy\);/.test(GP), act.length);
  // 斷線卡住 ⇒ 15 秒放棄，不會一直鎖住大廳按鈕
  const FA = await bundle('src/lib/friends/friends-api.ts', { '$lib/firebase': 'export const auth = {}; export const db = {};' }, 'g17.mjs', { 'import.meta.env': JSON.stringify({ VITE_ORACLE_API_URL: 'https://t.local' }) }).catch((e) => { chk('G17 friends-api 打包', false, e.message); return null; });
  if (FA) {
    const ost = AbortSignal.timeout; let ms = 0, sig = null;
    const run = (f) => { AbortSignal.timeout = f; return Promise.race([FA.acceptRoomInvite({ uid: 'u', token: 't', fetchImpl: (u, i) => new Promise((ok, no) => { sig = i.signal; if (!sig) ok(new Response('{"roomId":"AB12","as":"player","friendsApi":1}', { headers: { 'content-type': 'application/json' } })); sig?.addEventListener('abort', () => no(new Error('abort'))); }) }, 'abc12345'), new Promise((y) => setTimeout(() => y('卡住'), 800))]); };
    let r, r2; try { r = await run((t) => { ms = t; const a = new AbortController(); setTimeout(() => a.abort(), 5); return a.signal; }); var s1 = sig; r2 = await run(undefined); } finally { AbortSignal.timeout = ost; }
    chk('G18 舊瀏覽器沒有逾時功能 ⇒ 接受照常可用', r2?.ok === true && r2.data?.roomId === 'AB12', r2); sig = s1;
    chk('G17 接受邀請沒有回應 ⇒ 15 秒後放棄並回「連線失敗」', ms === 15000 && !!sig?.aborted && r?.ok === false && r.kind === 'network', { ms, r });
    let r3; try { AbortSignal.timeout = () => { const c = new AbortController(); c.abort(); return c.signal; };
      r3 = await FA.acceptRoomInvite({ uid: 'u', token: 't', fetchImpl: async () => ({ status: 200, ok: true, headers: { get: () => 'application/json' }, json: async () => { throw new Error('abort'); } }) }, 'abc12345'); } finally { AbortSignal.timeout = ost; }
    chk('G19 內容讀到一半逾時 ⇒ 說連線失敗，不說伺服器沒有這個功能', r3?.kind === 'network', r3);
  }
}
done();
