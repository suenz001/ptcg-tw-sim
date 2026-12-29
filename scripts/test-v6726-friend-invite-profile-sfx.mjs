#!/usr/bin/env node
// ⭐v6.726（server v2.08）站長 2026-12-14 五項需求的守衛：
//   A 好友邀請進房（伺服器）：用真的 Express 起本機伺服器，掛上「出貨碼本尊」——核心 /api/rooms 替身路由、
//     v1.17 大廳合併輪詢區塊（PTCG-ROOMS-COMBINED）、本版 v208-friend-room-invite 區塊，用真的 HTTP 請求驗：
//     A1 邀請的各道驗證（不是好友、不在房、房滿、已開打、自動配對房、對方已在房、太快）；
//     A2 ⭐⭐ 零新負擔：沒有任何邀請時，帶 iv 的輪詢跟不帶 iv 的回應逐位元相同、照樣 204；
//     A3 被邀請的人：下一發 200 並帶 inv，之後同一份邀請照樣 204；別人不受影響；過期後 200 清掉 inv；
//     A4 掛載順序：本版中介層被搬到合併輪詢中介層的正前方。
//   B 收件碼（審查 P2-1）：伺服器用秘密 HMAC 算、由 /me 發給本人；拿公開 uid 自己算（舊 FNV 寫法）偷看不到別人的邀請；client 沒有自算的函式。
//   C client 收件匣：sanitize／ingest／pickRoomInvite（過期、按掉、房間不在、已開打、房滿、我已在房、私密房也要找得到）。
//   D 大廳輪詢：oracleListRoomsCombined 有收件碼時多帶 &iv=、收到 inv 會交給收件匣；沒有注入時 URL 逐字同舊版。
//   E 名片投稿互動預設顯示：三態判準真值表＋公開名片實跑（沒設定過且互動 > 0 ⇒ 顯示；= 0 ⇒ 不顯示；明確關閉 ⇒ 連查都不查）；
//     編輯器沒動過切換鈕就不送這個欄位。
//   F 手機名片代表榮譽：splitHonorEventName 三段接回逐字相等；名次獨立不縮；窄畫面藏時段。
//   G 音效：match-found／coin-spin 有名字、有分 bus、playSfx 有分派；配對成功與開局擲幣都有接上。
//   S 自由識別字掃描（共用 lib）。HEAD-FAIL：v6.725 沒有這些東西，逐條各自紅。
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { normEol } from './lib/eol-agnostic.mjs';
import { freeNamesCheck } from './lib/free-names-check.mjs';
import { stripCommentsBlank } from './lib/strip-comments.mjs';
import { styleBlockOf } from './lib/svelte-style-block.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(import.meta.url);
const express = require('express');

let pass = 0, fail = 0; const fails = [];
function chk(name, cond, extra) {
  if (cond) { pass++; console.log('  ✅ ' + name); }
  else { fail++; fails.push(name); console.log('  ❌ ' + name + (extra ? '  ' + String(extra).slice(0, 300) : '')); }
}
const R = (p) => { try { return normEol(readFileSync(join(ROOT, p), 'utf8')); } catch { return ''; } };
const SAP = R('oracle-admin/server_admin_patch.js');
function sentinel(src, tag) {
  const a = src.indexOf('// >>> ' + tag + '\n'); if (a < 0) return '';
  const b = src.indexOf('// <<< ' + tag + '\n', a); if (b < 0) return '';
  return src.slice(src.indexOf('\n', a) + 1, b);
}
function fnSrc(src, name) {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) return '';
  let d = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (d === 0) return src.slice(i, k + 1); } }
  return '';
}

// ── client 模組（esbuild 打包，實跑）──
const S = join(ROOT, '.v6726-s.js'), E = join(ROOT, '.v6726-e.ts'), O = join(ROOT, '.v6726-o.mjs');
process.on('exit', () => { for (const p of [S, E, O]) { try { unlinkSync(p); } catch { /* noop */ } } });
let C = {};
try {
  writeFileSync(S, 'export const base="";export const assets="";');
  writeFileSync(E, [
    "export * from './src/lib/friends/room-invite';",
    "export { splitHonorEventName } from './src/lib/profile/profile-api';",
  ].join('\n'));
  await build({ entryPoints: [E], outfile: O, bundle: true, format: 'esm', platform: 'node', target: 'node20',
    alias: { $lib: join(ROOT, 'src/lib'), '$app/paths': S, '$app/environment': S }, logLevel: 'silent',
    external: ['firebase/*', 'firebase'] });
  C = await import(pathToFileURL(O).href);
} catch (e) { console.log('  （client 模組打包失敗：' + String(e && e.message).slice(0, 200) + '）'); C = {}; }
const MISSING = () => { throw new Error('MISSING'); };
const F = (n) => (typeof C[n] === 'function' ? C[n] : MISSING);
const T = (name, fn) => { try { const r = fn(); chk(name, r === true, r === true ? '' : JSON.stringify(r)); } catch (e) { chk(name, false, e && e.message); } };

// ════════════════════════════════════════════════════════════════════════════
const RINV = sentinel(SAP, 'v208-friend-room-invite');
const SRV_HASH = fnSrc(SAP, '_frHash');
let srvHash = null;
try { srvHash = new Function(SRV_HASH + '\nreturn _frHash;')(); } catch { srvHash = null; }

// ════════════════════════════════════════════════════════════════════════════
console.log('── A. 伺服器：邀請端點＋大廳輪詢收件（真 Express、真 HTTP） ──');
const RC = (() => { const a = SAP.indexOf('// >>> PTCG-ROOMS-COMBINED-BLOCK-START'); const b = SAP.indexOf('// <<< PTCG-ROOMS-COMBINED-BLOCK-END'); return a >= 0 && b > a ? SAP.slice(SAP.indexOf('\n', a) + 1, b) : ''; })();
chk('A0 抽得到合併輪詢區塊與本版邀請區塊', RC.length > 2000 && RINV.length > 3000, RINV.length);
const NOW0 = Date.now(); let skew = 0; const _dn = Date.now; Date.now = () => _dn() + skew;
const rooms = new Map();
const mkRoom = (id, o = {}) => ({ _id: id, _version: 1, status: 'lobby', roomName: '房' + id, schemaVersion: 2, createdAt: 1, updatedAt: 1, heartbeats: { 0: 1 }, seats: [], ...o });
rooms.set('ROOM1', mkRoom('ROOM1', { seats: [{ uid: 'o-host', name: '房主小明', email: 'host@x.com' }, { uid: null, name: null, email: null }] }));
rooms.set('FULL1', mkRoom('FULL1', { seats: [{ uid: 'o-host', name: '房主小明', email: 'host@x.com' }, { uid: 'o-z', name: 'Z', email: 'z@x.com' }] }));
rooms.set('PLAY1', mkRoom('PLAY1', { status: 'playing', seats: [{ uid: 'o-host', name: '房主小明', email: 'host@x.com' }, { uid: null }] }));
rooms.set('AUTO1', mkRoom('AUTO1', { autoMatch: true, seats: [{ uid: 'o-host', name: '房主小明', email: 'host@x.com' }, { uid: null }] }));
rooms.set('OTHR1', mkRoom('OTHR1', { seats: [{ uid: 'o-q', name: 'Q', email: 'q@x.com' }, { uid: null }] }));
rooms.set('INRM1', mkRoom('INRM1', { seats: [{ uid: 'o-host', name: '房主小明', email: 'host@x.com' }, { uid: 'o-f', name: '好友', email: 'friend@x.com' }] }));
const dbCalls = [];
const db = { collection: (name) => ({
  find: (q, o) => { dbCalls.push({ name, op: 'find' }); return { limit: () => ({ sort: () => ({ toArray: async () => [...rooms.values()].filter((r) => r.status === 'lobby' || r.status === 'playing').map((r) => JSON.parse(JSON.stringify(r))) }) }) }; },
  findOne: async (q) => { dbCalls.push({ name, op: 'findOne' }); return name === 'rooms' ? (rooms.has(q._id) ? JSON.parse(JSON.stringify(rooms.get(q._id))) : null) : null; },
}) };
const FRIENDS = {
  f0000001: { a: 'friend@x.com', b: 'host@x.com', status: 'accepted', fid: 'f0000001' },
  f0000002: { a: 'host@x.com', b: 'pend@x.com', status: 'pending', fid: 'f0000002' },
  f0000003: { a: 'host@x.com', b: 'blk@x.com', status: 'blocked', blockedBy: 'blk@x.com', fid: 'f0000003' },
};
const UIDS = { 'friend@x.com': 'FBUID_FRIEND', 'blk@x.com': 'FBUID_BLK' };
const fakeGate = async (req, res) => {
  const who = req.headers['x-test-user'];
  if (!who) { res.status(401).json({ error: 'auth', code: 'friends-auth-required' }); return null; }
  return { uid: 'FB_' + who, email: who, nick: 'nick-' + who };
};
const fakeFindMine = async (c, me, fid) => { const d = FRIENDS[fid]; return d && (d.a === me || d.b === me) ? d : null; };
const TADMIN = { apps: [1], auth: () => ({ getUserByEmail: async (em) => { if (UIDS[em]) return { uid: UIDS[em] }; throw new Error('not found'); } }) };
const logs = [];
const fakeConsole = { log: (...a) => logs.push(a.join(' ')), warn: (...a) => logs.push('W ' + a.join(' ')) };
const app = express();
app.use(express.json());
// 核心 /api/rooms 替身（合併輪詢 fail-open 時才會到這裡）
app.get('/api/rooms', (req, res) => res.json({ rooms: [], core: true }));
let srv = null, base = '', RINVX = null;
try {
  await new Function('app', 'db', 'console', '"use strict"; return (async () => {\n' + RC + '\n})();')(app, db, fakeConsole);
  RINVX = await new Function('app', 'db', 'console', '_frGate', '_frFindMine', 'FR_COLL', '_frNormEmail', '_frNick', '_frHash', 'TADMIN', '_frFail',
    '"use strict"; return (async () => {\n' + RINV + '\nreturn { keyFor: _frRinvKeyFor };\n})();')(app, db, fakeConsole, fakeGate, fakeFindMine, 'friendships',
    (v) => (typeof v === 'string' && v.includes('@') ? v.trim().toLowerCase() : null),
    (v) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 40) : null), srvHash, TADMIN,
    (res, e) => res.status(500).json({ error: String(e && e.message) }));
  srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  base = 'http://127.0.0.1:' + srv.address().port;
} catch (e) { console.log('  （伺服器起不來：' + String(e && e.message).slice(0, 200) + '）'); }
const stack = (app._router && app._router.stack) || [];
const idxOf = (name) => stack.findIndex((l) => l && l.handle && l.handle.name === name);
chk('A4a ⭐ 本版中介層在合併輪詢中介層的正前方（否則合併輪詢先回應，邀請永遠送不到）',
  idxOf('_frRinvRoomsMw') >= 0 && idxOf('_frRinvRoomsMw') + 1 === idxOf('_roomsCombinedMw'), idxOf('_frRinvRoomsMw') + '/' + idxOf('_roomsCombinedMw'));
chk('A4b log 印出 hoisted=true', logs.some((l) => l.includes('room-invite endpoint registered (v2.08) rooms-hook hoisted=true')), logs.join('|'));
async function poll(q, h) {
  if (!base) return { status: 0, body: null, text: '' };
  const r = await fetch(base + '/api/rooms?status=' + encodeURIComponent('lobby,playing') + (h ? '&h=' + encodeURIComponent(h) : '') + (q || ''), { headers: { authorization: 'Bearer t' } });
  const text = await r.text();
  let body = null; try { body = text ? JSON.parse(text) : null; } catch { body = null; }
  return { status: r.status, body, text };
}
async function invite(user, fid, roomId) {
  if (!base) return { status: 0, body: null };
  const r = await fetch(base + '/api/friends/room-invite', { method: 'POST', headers: { 'content-type': 'application/json', ...(user ? { 'x-test-user': user } : {}) }, body: JSON.stringify({ fid, roomId }) });
  let body = null; try { body = await r.json(); } catch { body = null; }
  return { status: r.status, body };
}
const keyFor = async (u) => { try { return RINVX && typeof RINVX.keyFor === 'function' ? await RINVX.keyFor(u) : null; } catch { return null; } };
const KEY_F = (await keyFor('FBUID_FRIEND')) || 'x'.repeat(24);
const KEY_OTHER = (await keyFor('FBUID_NOBODY')) || 'y'.repeat(24);
const KEY_BLK = (await keyFor('FBUID_BLK')) || 'z'.repeat(24);
// ── B. 收件碼 ──
chk('B1 收件碼是 24 個十六進位字元、同一個 uid 每次一樣、不同 uid 不一樣',
  /^[0-9a-f]{24}$/.test(KEY_F) && KEY_F === (await keyFor('FBUID_FRIEND')) && KEY_F !== KEY_OTHER && !!RINVX, KEY_F);
const NAIVE_F = srvHash ? srvHash('ptcg-room-invite|FBUID_FRIEND') : '';
chk('B2 ⭐ 不能用公開的 uid 自己算出來（不等於沒有秘密的雜湊）', !!NAIVE_F && NAIVE_F !== KEY_F);
chk('B3 收件碼用 HMAC-SHA256＋主機秘密檔（重啟不變）', /createHmac\('sha256', sec\)/.test(RINV) && RINV.includes("FR_RINV_SECRET_FILE = '/opt/ptcg/api/.room-invite-secret'") && /mode: 0o600/.test(RINV));
chk('B4 /me 把收件碼發給本人；client 不自己算（room-invite.ts 沒有雜湊函式）',
  SAP.includes('roomInviteKey: await _frRinvKeyFor(me.uid).catch(() => null),') && !/frHash|roomInviteKey/.test(R('src/lib/friends/room-invite.ts')));
const GPX = stripCommentsBlank(R('src/routes/game/+page.svelte'));
chk('B5 遊戲頁用 /me 發的收件碼設定輪詢（不是自己算）', /myRoomInviteKey = typeof r\.data\.roomInviteKey === 'string' \? r\.data\.roomInviteKey : null;/.test(GPX) && /setRoomInviteProbe\(on \? myRoomInviteKey : null\);/.test(GPX));
// A2 沒有任何邀請：帶 iv 與不帶 iv 逐位元相同、照樣 204
const p0 = await poll('');
const p0iv = await poll('&iv=' + KEY_F);
chk('A2a ⭐⭐ 沒有任何邀請時，帶 iv 的回應與不帶 iv 逐位元相同（零新負擔）', p0.status === 200 && p0.text === p0iv.text, p0.status + ' ' + p0iv.text.slice(0, 80));
const p0b = await poll('&iv=' + KEY_F, p0.body && p0.body.h);
chk('A2b 沒有任何邀請時，帶 iv＋同一個 h ⇒ 照樣 204', p0b.status === 204, p0b.status);
const findsBefore = dbCalls.filter((c) => c.name === 'rooms' && c.op === 'findOne').length;
chk('A2c 輪詢不會多查 DB（邀請中介層不碰 DB）', findsBefore === 0, findsBefore);
// A1 各道驗證
const aNoAuth = await invite(null, 'f0000001', 'ROOM1');
chk('A1a 沒登入 ⇒ 401', aNoAuth.status === 401, aNoAuth.status);
const aPend = await invite('host@x.com', 'f0000002', 'ROOM1');
chk('A1b 不是好友（pending）⇒ 什麼都不放；回應與一般成功相同（v6.775：不能從回應分辨解除、封鎖、查無此人）', aPend.status === 200 && aPend.body && aPend.body.ok === true && !aPend.body.code, JSON.stringify(aPend));
skew += 4000;
const aBad = await invite('host@x.com', 'f0000001', 'ab');
chk('A1c 房號格式錯 ⇒ 400', aBad.status === 400, aBad.status);
const cases = [['OTHR1', 403, 'friends-rinv-not-in-room'], ['FULL1', 409, 'friends-rinv-full'], ['PLAY1', 409, 'friends-rinv-not-lobby'],
  ['AUTO1', 409, 'friends-rinv-not-lobby'], ['NOPE9', 404, 'friends-rinv-room-gone'], ['INRM1', 409, 'friends-rinv-already-in']];
for (const [rid, st, code] of cases) {
  skew += 4000;
  const r = await invite('host@x.com', 'f0000001', rid);
  chk('A1d ' + rid + ' ⇒ ' + st + ' ' + code, r.status === st && r.body && r.body.code === code, JSON.stringify(r));
}
chk('A1e 上面那些被擋下的邀請一筆都沒有放進收件匣（被邀請方輪詢仍然沒有 inv）', !((await poll('&iv=' + KEY_F)).body || {}).inv);
skew += 11000;
const aOk = await invite('host@x.com', 'f0000001', 'ROOM1');
chk('A1f ⭐ 合格的邀請 ⇒ 200 ok', aOk.status === 200 && aOk.body && aOk.body.ok === true && aOk.body.friendsApi === 1, JSON.stringify(aOk));
const aFast = await invite('host@x.com', 'f0000001', 'ROOM1');
chk('A1g 3 秒內再邀 ⇒ 429', aFast.status === 429, aFast.status);
skew += 4000;
const aPair = await invite('host@x.com', 'f0000001', 'ROOM1');
chk('A1h 10 秒內對同一位好友再邀 ⇒ 429', aPair.status === 429, aPair.status);
skew += 4000;
const aBlk = await invite('host@x.com', 'f0000003', 'ROOM1');
chk('A1i 被對方封鎖 ⇒ 回 ok 但不放邀請（不洩漏封鎖）', aBlk.status === 200 && !((await poll('&iv=' + KEY_BLK)).body || {}).inv);
// A3 收件
const h0 = p0.body && p0.body.h;
const p1 = await poll('&iv=' + KEY_F, h0);
const inv1 = p1.body && p1.body.inv;
chk('A3a ⭐⭐ 被邀請的人：舊 h 也逼出 200，並帶 inv（房號、邀請人名字、剩餘毫秒）',
  p1.status === 200 && Array.isArray(inv1) && inv1.length === 1 && inv1[0].roomId === 'ROOM1' && inv1[0].from === '房主小明' && inv1[0].ttl > 0 && inv1[0].ttl <= 60000, p1.status + ' ' + JSON.stringify(inv1));
{
  const atk = await poll('&iv=' + NAIVE_F, h0);
  chk('A3a2 ⭐（審查 P2-1）攻擊者拿公開 uid 自己算的收件碼 ⇒ 看不到邀請', atk.status === 204 || !(atk.body && atk.body.inv), atk.status + ' ' + JSON.stringify(atk.body && atk.body.inv));
}
chk('A3b inv 不含 email／uid', !/@|FBUID|o-host/.test(JSON.stringify(inv1 || [])));
chk('A3c h 後面接上邀請簽章', typeof (p1.body && p1.body.h) === 'string' && p1.body.h.startsWith(h0 + '~'), p1.body && p1.body.h);
const p2 = await poll('&iv=' + KEY_F, p1.body && p1.body.h);
chk('A3d ⭐ 同一份邀請、房間沒變 ⇒ 照樣 204（不會每 2 秒都拿整包）', p2.status === 204, p2.status);
const pOther = await poll('&iv=' + KEY_OTHER, h0);
chk('A3e ⭐ 沒被邀請的人：帶原本的 h 照樣 204、沒有 inv', pOther.status === 204, pOther.status);
const pNoIv = await poll('', h0);
chk('A3f 沒帶 iv（匿名／舊版）：照樣 204', pNoIv.status === 204, pNoIv.status);
skew += 61000;
const p3 = await poll('&iv=' + KEY_F, p1.body && p1.body.h);
chk('A3g 過期之後：帶著舊簽章的 h ⇒ 200、沒有 inv（收件匣清空）、h 不再帶簽章',
  p3.status === 200 && p3.body && !('inv' in p3.body) && p3.body.h === h0, p3.status + ' ' + JSON.stringify(p3.body && p3.body.h));
const p4 = await poll('&iv=' + KEY_F, p3.body && p3.body.h);
chk('A3h 過期清掉之後回到 204', p4.status === 204, p4.status);
{
  // ⭐ ① 平常（一筆邀請都沒有）連請求都不看：用會記錄讀取的假 req 直接呼叫中介層本尊
  const li = idxOf('_frRinvRoomsMw');
  let reads = 0, nexted = false;
  const req = new Proxy({ method: 'GET', originalUrl: '/api/rooms?status=lobby%2Cplaying&iv=' + KEY_F, url: '/', headers: {} }, { get(t, k) { reads++; return t[k]; } });
  if (li >= 0) stack[li].handle(req, {}, () => { nexted = true; });
  chk('A2d ⭐ 沒有任何邀請時中介層第一行就放行（連請求的欄位都不讀）', li >= 0 && nexted && reads === 0, 'reads=' + reads);
}
if (srv) srv.close();
Date.now = _dn;

// ════════════════════════════════════════════════════════════════════════════
console.log('── C. client 收件匣 ──');
T('C1 sanitize：壞欄位丟掉、ttl 夾到 180 秒（v6.774 站長：3 分鐘）、最多 5 筆、房號轉大寫', () => {
  const s = F('sanitizeRoomInvites')([{ id: 'abcd1234', roomId: 'room1', from: '小明', ttl: 999999 }, { id: 'x', roomId: 'ROOM1', from: 'a', ttl: 1 },
    { id: 'abcd1235', roomId: 'R!', from: 'a', ttl: 1000 }, null, 5, { id: 'abcd1236', roomId: 'ROOM2', from: '', ttl: 0 }], 1000);
  return (s.length === 1 && s[0].roomId === 'ROOM1' && s[0].expAt === 181000 && s[0].from === '小明') || s;
});
T('C2 sanitize：不是陣列 ⇒ 空清單', () => F('sanitizeRoomInvites')(undefined, 0).length === 0 && F('sanitizeRoomInvites')({}, 0).length === 0);
T('C3 沒有收件碼 ⇒ 輪詢不多帶任何字；有收件碼 ⇒ &iv=', () => {
  F('__resetRoomInvitesForTest')();
  const a = F('roomInviteProbeQuery')();
  F('setRoomInviteProbe')('0123456789abcdef01234567');
  const b = F('roomInviteProbeQuery')();
  F('setRoomInviteProbe')('壞掉的');
  const c = F('roomInviteProbeQuery')();
  return (a === '' && b === '&iv=0123456789abcdef01234567&ic=3' && c === '') || [a, b, c];
});
T('C4 ingest：收到 inv 通知訂閱者；200 沒有 inv ⇒ 清空；沒有收件碼 ⇒ 不收', () => {
  F('__resetRoomInvitesForTest')();
  const seen = [];
  F('subscribeRoomInvites')((l) => seen.push(l.length));
  F('ingestRoomInvites')([{ id: 'abcd1234', roomId: 'ROOM1', from: 'a', ttl: 5000 }], 0);
  F('setRoomInviteProbe')('0123456789abcdef01234567');
  F('ingestRoomInvites')([{ id: 'abcd1234', roomId: 'ROOM1', from: 'a', ttl: 5000 }], 0);
  F('ingestRoomInvites')(undefined, 0);
  return JSON.stringify(seen) === '[0,1,0]' || seen;
});
const lobby = (id, seats, o = {}) => ({ roomId: id, status: 'lobby', roomName: '房' + id, seats, ...o });
const inv = (id, roomId, expAt = 10000) => ({ id, roomId, from: '小明', expAt });
T('C5 ⭐ pickRoomInvite：合格 ⇒ 給房名與房主（安全規定：一定看得到是哪一間房）', () => {
  const p = F('pickRoomInvite')([inv('i1', 'ROOM1')], [lobby('ROOM1', [{ uid: 'h', name: '房主' }, { uid: null }])], new Set(), 0, 'me');
  return (p && p.invite.id === 'i1' && p.roomName === '房ROOM1' && p.hostName === '房主') || p;
});
T('C6 私密房（大廳不列出）也找得到：用的是未過濾的列表', () => !!F('pickRoomInvite')([inv('i1', 'ROOM1')], [lobby('ROOM1', [{ uid: 'h', name: '房主' }], { visible: false })], new Set(), 0, 'me'));
T('C7 不跳：過期／按掉／房間不在／已開打／房滿／我已在房', () => {
  const P = F('pickRoomInvite');
  const ok1 = [{ uid: 'h', name: '房主' }, { uid: null }];
  const r = [
    P([inv('i1', 'ROOM1', 5)], [lobby('ROOM1', ok1)], new Set(), 10, 'me'),
    P([inv('i1', 'ROOM1')], [lobby('ROOM1', ok1)], new Set(['i1']), 0, 'me'),
    P([inv('i1', 'ROOM1')], [lobby('ROOM2', ok1)], new Set(), 0, 'me'),
    P([inv('i1', 'ROOM1')], [lobby('ROOM1', ok1, { status: 'playing' })], new Set(), 0, 'me'),
    P([inv('i1', 'ROOM1')], [lobby('ROOM1', [{ uid: 'h' }, { uid: 'z' }])], new Set(), 0, 'me'),
    P([inv('i1', 'ROOM1')], [lobby('ROOM1', [{ uid: 'h' }, { uid: 'me' }])], new Set(), 0, 'me'),
    P([inv('i1', 'ROOM1')], [lobby('ROOM1', [{ uid: 'me' }, { uid: null }])], new Set(), 0, 'me'),
  ];
  return r.every((x) => x === null) || r;
});
T('C8 多筆時取最新的那筆（清單後面）', () => {
  const p = F('pickRoomInvite')([inv('i1', 'ROOM1'), inv('i2', 'ROOM2')], [lobby('ROOM1', [{ uid: 'h' }]), lobby('ROOM2', [{ uid: 'k', name: 'K' }])], new Set(), 0, 'me');
  return (p && p.invite.id === 'i2') || p;
});

// ════════════════════════════════════════════════════════════════════════════
console.log('── D. 大廳輪詢（oracleListRoomsCombined 原文實跑） ──');
const OC = R('src/lib/game/oracle-client.ts');
function extractFn(src, name) {
  const i = src.indexOf('function ' + name + '('); if (i < 0) return '';
  const start = src.lastIndexOf('\n', i) + 1; const j = src.indexOf('\n}', i);
  return src.slice(start, j + 2).replace(/^export /, '');
}
const ts2js = (s) => require('esbuild').transformSync(s, { loader: 'ts' }).code;
async function runOLRC(inject) {
  const js = 'const ROOMS_UNCHANGED = Symbol("u");\nconst ROOMS_COMBINED_UNSUPPORTED = Symbol("n");\n' + ts2js(extractFn(OC, 'oracleListRoomsCombined'));
  const urls = []; const ingested = [];
  const api = async (p) => { urls.push(p); return { rooms: [], combined: true, h: 'h1', inv: [{ id: 'q' }] }; };
  const prev = globalThis.__ptcgRoomInviteHook;
  globalThis.__ptcgRoomInviteHook = inject ? { probeQuery: () => '&iv=0123456789abcdef01234567', ingest: (x) => ingested.push(x) } : undefined;
  try {
    const fn = new Function('oracleApi', js + '\n;return oracleListRoomsCombined;')(api);
    await fn('h0');
  } finally { globalThis.__ptcgRoomInviteHook = prev; }
  return { urls, ingested };
}
try {
  const a = await runOLRC(true);
  chk('D1 ⭐ 有收件碼 ⇒ URL 多帶 &iv=，收到的 inv 交給收件匣', a.urls[0] && a.urls[0].endsWith('&h=h0&iv=0123456789abcdef01234567') && a.ingested.length === 1 && a.ingested[0][0].id === 'q', JSON.stringify(a));
  const b = await runOLRC(false);
  chk('D2 舊守衛的抽取實跑（沒注入那兩個名字）⇒ URL 逐字同舊版、不會丟例外', b.urls[0] === '/api/rooms?status=lobby%2Cplaying&h=h0', b.urls[0]);
  chk('D3 oracle-client.ts 沒有多 import（舊守衛把它轉成 CJS 實跑，多一個 import 就變 require 炸掉）', !/room-invite/.test(OC.split('\n').filter((l) => /^import /.test(l)).join('\n')));
  F('__resetRoomInvitesForTest')();
  const hk = globalThis.__ptcgRoomInviteHook;
  F('setRoomInviteProbe')('0123456789abcdef01234567');
  chk('D4 room-invite 模組載入時把掛勾掛到 globalThis，掛勾就是本尊', !!hk && hk.probeQuery() === '&iv=0123456789abcdef01234567&ic=3' && C.ROOM_INVITE_HOOK_KEY === '__ptcgRoomInviteHook');
  F('__resetRoomInvitesForTest')();
} catch (e) { chk('D1/D2 oracleListRoomsCombined 抽取實跑', false, e && e.message); }

// ════════════════════════════════════════════════════════════════════════════
console.log('── E. 名片投稿互動預設顯示 ──');
const PDEF = sentinel(SAP, 'v208-profile-post-engagement-default');
let eff = null, pref = null;
try { const m = new Function(PDEF + '\nreturn { e: _profEffectiveShowPostEngagement, p: _profPostEngagementPref };')(); eff = m.e; pref = m.p; } catch { eff = null; }
T('E1 ⭐ 三態真值表：明確 true／false 照玩家；沒設定過 ⇒ 互動 > 0 才顯示；算不出來 ⇒ 不顯示', () => {
  const rows = [[true, 0, true], [true, null, true], [false, 99, false], [null, 3, true], [null, 0, false], [null, null, false], [undefined, 1, true]];
  return rows.every(([p, e, want]) => eff(p, e) === want) || rows.map(([p, e]) => eff(p, e));
});
T('E2 ⭐（審查 P2-2）pref：true 算明確；false 只有帶 showPostEngagementSetAt 才算明確關閉（舊版編輯器存檔寫進去的 false 當沒設定過）', () =>
  pref({ showPostEngagement: true }) === true && pref({ showPostEngagement: false, showPostEngagementSetAt: 5 }) === false
  && pref({ showPostEngagement: false }) === null && pref({}) === null && pref(null) === null && pref({ showPostEngagement: 'true' }) === null);
// 公開名片實跑（抽出 _profBuildPublicCard，替身注入）
const PBC = fnSrc(SAP, '_profBuildPublicCard');
async function runCard(doc, engagement) {
  const loads = [];
  const f = new Function('db', 'PROF_COLL', '_frNormEmail', '_profLoadSummary', '_profIsGoogleVerified', '_profLoadPostEngagement', 'PROF_MAX_HONORS',
    'friendsEnabled', '_frPairId', 'FR_COLL', '_profKeyForEmail', '_profClampCrop', '_profClampFrame', '_profEffectiveShowPostEngagement', '_profPostEngagementPref',
    '"use strict"; return async ' + PBC.replace(/^async /, '') + ';')(
    { collection: () => ({ findOne: async () => doc }) }, 'p', (v) => v, async () => ({ honors: [], champOfficial: 0, champCommunity: 0, totalWins: 0 }),
    async () => false, async (uid) => { loads.push(uid); return engagement; }, 10, async () => false, () => '', 'f', () => 'k', (x) => x || null, (x) => x || null, eff, pref);
  const card = await f('a@x.com', '', '', '');
  return { card, loads };
}
try {
  const r1 = await runCard({ uid: 'U1' }, 7);
  chk('E3 ⭐ 沒設定過、互動 7 ⇒ 公開名片顯示 7', r1.card.showPostEngagement === true && r1.card.postEngagement === 7 && r1.loads.length === 1, JSON.stringify(r1));
  const r2 = await runCard({ uid: 'U1' }, 0);
  chk('E4 ⭐ 沒設定過、互動 0 ⇒ 不顯示（數字也不回）', r2.card.showPostEngagement === false && r2.card.postEngagement === null, JSON.stringify(r2.card));
  const r3 = await runCard({ uid: 'U1', showPostEngagement: false, showPostEngagementSetAt: 1 }, 9);
  chk('E5 明確關閉 ⇒ 不顯示，而且連查都不查（不加 DB 負擔）', r3.card.showPostEngagement === false && r3.loads.length === 0, JSON.stringify(r3));
  const r4 = await runCard({ uid: 'U1', showPostEngagement: true }, 0);
  chk('E6 明確開啟、互動 0 ⇒ 照玩家意思顯示 0', r4.card.showPostEngagement === true && r4.card.postEngagement === 0, JSON.stringify(r4.card));
  const r3b = await runCard({ uid: 'U1', showPostEngagement: false }, 9);
  chk('E5b ⭐（審查 P2-2）v6.724～v6.725 存過名片（false、沒有 SetAt）、互動 9 ⇒ 顯示', r3b.card.showPostEngagement === true && r3b.card.postEngagement === 9, JSON.stringify(r3b.card));
  const r5 = await runCard({}, 5);
  chk('E7 名片沒有 uid ⇒ 不查、不顯示', r5.card.showPostEngagement === false && r5.loads.length === 0, JSON.stringify(r5));
} catch (e) { chk('E3~E7 公開名片實跑', false, e && e.message); }
const ED = stripCommentsBlank(R('src/lib/profile/PlayerProfileEditor.svelte'));
const EDSAVE = ED.slice(ED.indexOf('saveMyProfile(ctx, {'), ED.indexOf('});', ED.indexOf('saveMyProfile(ctx, {')));
chk('E8 編輯器：沒動過切換鈕就不送 showPostEngagement（不把「自動」寫死）', EDSAVE.length > 50 && /\.\.\.\(postEngagementTouched \? \{ showPostEngagement \} : \{\}\)/.test(EDSAVE) && !/\n\s*showPostEngagement,/.test(EDSAVE), EDSAVE);
chk('E9 編輯器：按切換鈕才標記 touched；載入／存檔後重設', /showPostEngagement = !showPostEngagement; postEngagementTouched = true;/.test(ED) && (ED.match(/postEngagementTouched = false;/g) || []).length === 2);
chk('E11（審查 P2-2）存檔：不帶 postEngagementExplicit 的 false 忽略；明確選擇才寫 SetAt；新版前端一律帶旗標',
  SAP.includes("if (b.showPostEngagement === true || (b.showPostEngagement === false && b.postEngagementExplicit === true)) {") && SAP.includes('updateDoc.showPostEngagementSetAt = now;')
  && /clean\.showPostEngagement = payload\.showPostEngagement;\s*clean\.postEngagementExplicit = true;/.test(stripCommentsBlank(R('src/lib/profile/profile-api.ts'))));
chk('E10 /me 與 save 都回有效值與三態設定', (SAP.match(/postEngagementPref: _profPostEngagementPref\(/g) || []).length === 2 && SAP.includes('_profEffectiveShowPostEngagement(_profPostEngagementPref(current), postEngagement)'));

// ════════════════════════════════════════════════════════════════════════════
console.log('── F. 手機名片代表榮譽 ──');
T('F1 ⭐ 拆出開賽時段；三段接回逐字等於原字串', () => {
  const xs = ['網站賽-311【21:00 瑞士制】', '網站賽-12【19:00 單淘汰】', '週末社群賽', '', '9:30早鳥賽', '比賽 2026-12-14 21:00', '12:345 奇怪'];
  return xs.every((x) => { const p = F('splitHonorEventName')(x); return p.before + p.time + p.after === x; }) || 'join';
});
T('F2 「網站賽-311【21:00 瑞士制】」⇒ 時段是「21:00 」', () => {
  const p = F('splitHonorEventName')('網站賽-311【21:00 瑞士制】');
  return (p.before === '網站賽-311【' && p.time === '21:00 ' && p.after === '瑞士制】') || p;
});
T('F3 沒有時段 ⇒ 整段在 before', () => { const p = F('splitHonorEventName')('週末社群賽'); return (p.before === '週末社群賽' && p.time === '' && p.after === '') || p; });
const MO = R('src/lib/profile/PlayerProfileModal.svelte');
const MOS = styleBlockOf(MO, 'PlayerProfileModal.svelte');
chk('F4 ⭐ 名次是獨立一段、不會被縮掉；賽事名可以省略', /<b class="ppm-h-place">・\{h\.placementLabel\}<\/b>/.test(MO) && /\.ppm-h-place \{[^}]*flex-shrink: 0;/.test(MOS) && /\.ppm-h-ev \{[^}]*text-overflow: ellipsis;/.test(MOS));
chk('F5 ⭐ 手機窄畫面藏開賽時段', /@media \(max-width: 600px\) \{\s*\.ppm-h-time \{ display: none; \}/.test(MOS) && MO.includes('<span class="ppm-h-time">{hp.time}</span>'));

// ════════════════════════════════════════════════════════════════════════════
console.log('── G. 音效 ──');
const SFX = stripCommentsBlank(R('src/lib/audio/sfx.ts'));
chk('G1 SfxName 有 match-found 與 coin-spin', /\| 'match-found'/.test(SFX) && /\| 'coin-spin'/.test(SFX));
chk('G2 分 bus：match-found 走 sfx、coin-spin 走 ui', /name === 'match-found'/.test(SFX.slice(SFX.indexOf('function classifyBus'), SFX.indexOf('return \'status\''))) && /name === 'coin-spin'/.test(SFX.slice(SFX.indexOf('function classifyBus'), SFX.indexOf("return 'sfx'"))));
const PS = SFX.slice(SFX.indexOf('export function playSfx('), SFX.indexOf('// ═', SFX.indexOf('export function playSfx(')));
chk('G3 playSfx 有分派兩個新音效', PS.includes("name === 'match-found') playMatchFound(") && PS.includes("name === 'coin-spin') playCoinSpin(") && /function playMatchFound\(/.test(SFX) && /function playCoinSpin\(/.test(SFX));
const GP = stripCommentsBlank(R('src/routes/game/+page.svelte'));
const CMA = GP.slice(GP.indexOf('function cmApply('), GP.indexOf('async function cmStart('));
chk('G4 ⭐ 自動配對進入「找到對手」時播 match-found（只在從別的狀態轉進來那一次）', /if \(v\.state === 'found' && prev !== 'found'\) \{ try \{ playSfx\('match-found'\);/.test(CMA)
  // ⭐v6.755（Rule 40）：配對移到全站共用的 match-hub（同一個「剛轉進來」判準在 ranked-match-client；提示音在 match-hub-live 的 onFound）
  || (/if \(v\.state === 'found' && prev !== 'found'\) d\.onFound\?\.\(v\);/.test(R('src/lib/ranked/ranked-match-client.ts')) && /onFound: \(\) => \{[\s\S]{0,260}?playSfx\('match-found'\);/.test(R('src/lib/casual-match/match-hub-live.ts'))), CMA.length);
const CS = sentinel(R('src/routes/game/+page.svelte'), 'v6726-coin-sfx');
chk('G5 ⭐ 開局擲幣：進入旋轉播 coin-spin、揭曉播 coin', /if \(st === 'flipping'\) playSfx\('coin-spin'\);/.test(CS) && /else if \(st === 'revealing'\) playSfx\('coin', \{ force: true \}\);/.test(CS) && /if \(st === _coinSfxStage\) return;/.test(CS));
const GPR = R('src/routes/game/+page.svelte');
chk('G6 擲幣音效放在開局 overlay 指紋區段外面（test-v6364 A6 的區間不動）', GPR.indexOf('// >>> v6726-coin-sfx') >= 0 && GPR.indexOf('// >>> v6726-coin-sfx') < GPR.indexOf('  // ── 擲硬幣動畫（Session 34） ─'));
chk('G7 邀請確認視窗跳出時播提示音（同一筆只播一次）', /if \(!id \|\| id === _inviteSfxFor\) return;/.test(GP) && /_inviteSfxFor = id;\s*try \{ playSfx\('match-found'\);/.test(GP));

// ════════════════════════════════════════════════════════════════════════════
console.log('── S. 自由識別字掃描 ──');
for (const tag of ['v208-friend-room-invite', 'v208-profile-post-engagement-default']) {
  let r; try { r = freeNamesCheck(SAP, tag); } catch (e) { r = { ok: false, why: e && e.message }; }
  chk('S ' + tag + ' 用到的名稱都在作用域裡', r && r.ok === true, JSON.stringify(r));
}
chk('S2 掃描器正對照：塞一個不存在的名稱必須被抓到', (() => {
  const bad = SAP.replace('const FR_RINV_TTL_MS = 60000;', 'const FR_RINV_TTL_MS = 60000 + __noSuchHelper726();');
  try { const r = freeNamesCheck(bad, 'v208-friend-room-invite'); return r.ok === false; } catch { return false; }
})());

console.log('\n' + (fail ? '❌' : '✅') + ' test-v6726：' + pass + ' 通過、' + fail + ' 失敗' + (fail ? '\n  紅：' + fails.join('｜') : ''));
process.exit(fail ? 1 : 0);
