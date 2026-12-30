/** ⭐v6.776 好友邀請的伺服器環境（正式的好友區塊＋合併大廳區塊，接同一份假資料庫，用真的 HTTP 打）。取自 test-v6775 的 K 組。 */
import express from 'express';
import { join } from 'node:path';
import { readPatch, extractBlock, makeFakeDb, fakeTournIdentity, asUser, makeYield } from './friends-harness-v6282.mjs';
import { ROOT } from './friend-page-harness.mjs';

export async function friendServer() {
  const SAP = readPatch(join(ROOT, 'oracle-admin/server_admin_patch.js'));
  const FR = SAP.slice(SAP.indexOf('// >>> PTCG-FRIENDS-BLOCK-START'), SAP.indexOf('// <<< v208-friend-room-invite')), RC = extractBlock(SAP, '// >>> PTCG-ROOMS-COMBINED-BLOCK-START', '// <<< PTCG-ROOMS-COMBINED-BLOCK-END', 2000);
  let skew = 0; const now0 = Date.now; Date.now = () => now0() + skew;
  const E = (k) => k + '@x.com', hash = new Function(SAP.slice(SAP.indexOf('    function _frHash('), SAP.indexOf('\n    }', SAP.indexOf('    function _frHash(')) + 6) + '\nreturn _frHash')();
  const id = (x, y) => [E(x), E(y)].sort().join('|'), fid = (x, y) => hash(id(x, y));
  const row = (x, y) => { const [a, b] = id(x, y).split('|'); return { _id: id(x, y), fid: fid(x, y), a, b, status: 'accepted', requester: a, blockedBy: null, nickA: 'n', nickB: 'n', createdAt: 1, updatedAt: 1 }; };
  const seat = (k) => (k ? { uid: 'o-' + k, email: E(k), name: k } : { uid: null, email: null, name: null });
  const room = (_id, status, a, b, o = {}) => ({ _id, _version: 1, status, roomName: 'n', hostName: 'h', createdAt: 7, updatedAt: Date.now(), heartbeats: { 0: Date.now() }, seats: [seat(a), seat(b), ...Array.from({ length: 8 }, () => seat())], ...o });
  const IDX = { rooms: [{ status: 1, updatedAt: -1 }], tournamentRegistrations: [{ email: 1, registeredAt: -1, name: 1 }, { eventId: 1 }], tournamentEvents: [{ status: 1 }], tournamentMatches: [{ eventId: 1, status: 1 }] };
  /** hold：查單一房間時卡住；holdList：查大廳列表時卡住（要不要卡由守衛決定）。 */
  const T = { hold: null, holdList: null };
  const mk = async (rooms, o = {}) => {
    const pushes = [];
    const db = makeFakeDb({ tournamentConfig: [{ _id: 'friendsConfig', enabled: true }], friendships: ['ab', 'ac', 'ad'].map(([x, y]) => row(x, y)), rooms, tournamentRegistrations: o.regs ?? [], tournamentEvents: o.events ?? [], tournamentMatches: o.matches ?? [], tournamentPushPrefs: o.prefs ?? [], tournamentPushSubs: [] }, { indexes: IDX });
    const slowList = { collection: (n) => { const c = db.collection(n); return n !== 'rooms' ? c : new Proxy(c, { get: (t, k) => (k === 'find' ? (...a) => { const q = t.find(...a), w = new Proxy(q, { get: (x, m) => (m === 'toArray' ? async () => { const r = await x.toArray(); if (T.holdList) await T.holdList.p; return r; } : typeof x[m] === 'function' ? (...z) => { x[m](...z); return w; } : x[m]) }); return w; } : typeof t[k] === 'function' ? t[k].bind(t) : t[k]) }); } };
    const slow = { collection: (n) => { const c = db.collection(n); return n !== 'rooms' ? c : new Proxy(c, { get: (t, k) => (k === 'findOne' ? async (...a) => { const r = await t.findOne(...a); if (T.hold) await T.hold.p; return r; } : typeof t[k] === 'function' ? t[k].bind(t) : t[k]) }); } };
    const app = express(); app.use(express.json()); app.locals._adminScanYield = makeYield(200); const con = { log() {}, warn() {}, error() {} };
    app.get('/api/tournament/event', (q, s) => s.json({ events: [] })); app.all('/api/tournament/push/prefs', (q, s) => s.json({ orig: 1 })); app.get('/api/rooms', (q, s) => s.json({ rooms: [] }));
    const st = app._router.stack, ev = st.splice(st.findIndex((l) => l.route), 2);
    await new Function('app', 'db', 'console', 'return (async()=>{' + RC + '\n})()')(app, slowList, con);
    const X = await new Function('app', 'db', 'tournIdentity', 'isTournAdmin', 'TADMIN', 'console', 'ptcgPushTo', 'return (async()=>{' + FR + '\nreturn { keyFor: _frRinvKeyFor, map: _frRinv, last: _frRinvLast };})()')(app, slow, fakeTournIdentity, () => false, { apps: [1], auth: () => ({ getUserByEmail: async (e) => ({ uid: 'fb' + e[0] }) }) }, con, async (u) => { pushes.push(u); return 1; });
    st.push(...ev); const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); }), base = 'http://127.0.0.1:' + srv.address().port;
    const req = async (m, p, who, body, h = {}) => { const r = await fetch(base + p, { method: m, headers: { 'content-type': 'application/json', ...(who ? asUser({ uid: 'fb' + who, email: E(who), name: who }) : {}), ...h }, body: body ? JSON.stringify(body) : undefined }); const t = await r.text(); let b = null; try { b = JSON.parse(t); } catch { /* 204 */ } return { s: r.status, b, t }; };
    return { X, db, req, locals: app.locals, pushes, R: db._store.get('rooms'), close: () => srv.close(), inv: async (w, to, c, kind = 'duel') => { skew += 10100; return (await req('POST', '/api/friends/room-invite', w, { fid: fid(w, to), roomId: c, v: 2, kind })).b.id; }, acc: (w, i, as) => req('POST', '/api/friends/invite-accept', w, { id: i, ...(as ? { as } : {}) }) };
  };
  return { SAP, mk, room, seat, fid, E, T, skew: (ms) => { skew += ms; }, restoreClock: () => { Date.now = now0; } };
}
