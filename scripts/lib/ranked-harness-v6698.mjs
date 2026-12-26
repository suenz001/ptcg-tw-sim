// v6.698 積分賽守衛共用的替身工具（假 Mongo＋假 Express＋把 v190／v191 區塊載入實跑）。
//   沿用 test-v6695 的假 DB 語意（null／$in／$nin、$addToSet／$pull、寫入前後故障注入），另外：
//   ・身分可換（opt.identity：走真的 tournIdentity＋Firebase SDK 替身）；預設身分帶 emailVerified:true；
//   ・房間 PUT 可以模擬「差分 PUT 在送出前把 req.body 改寫成全量」與失敗的寫入；
//   ・公開幾個內部狀態給行為測試用（不在正式程式裡多開任何東西）。
import { flowSrc } from './match-flow-src.mjs';   // ⭐v6.753
import assert from 'node:assert/strict';

export function block(src, tag, min) {
  const a = src.indexOf('    // >>> ' + tag + '\n'), b = src.indexOf('    // <<< ' + tag + '\n');
  if (a < 0 || b < a) { const e = new Error('找不到 ' + tag + ' 區塊'); e.__rk = 1; throw e; }
  const s = src.slice(a, b);
  assert.ok(s.length > min, tag + ' 區塊太短');
  return s;
}
export const tick = () => new Promise((r) => setImmediate(r));

function getPath(doc, k) { return k.split('.').reduce((o, kk) => (o == null ? undefined : o[kk]), doc); }
export function matchOne(doc, filter) {
  for (const [k, cond] of Object.entries(filter || {})) {
    if (k === '$or') { if (!cond.some((f) => matchOne(doc, f))) return false; continue; }
    const v = getPath(doc, k);
    if (cond && typeof cond === 'object' && !Array.isArray(cond)) {
      for (const [op, x] of Object.entries(cond)) {
        const inc = (arr) => arr.includes(v) || (v === undefined && arr.includes(null));
        if (op === '$in' && !inc(x)) return false;
        if (op === '$nin' && inc(x)) return false;
        if (op === '$ne' && v === x) return false;
        if (op === '$lte' && !(v <= x)) return false;
        if (op === '$lt' && !(v < x)) return false;
        if (op === '$gt' && !(v > x)) return false;
        if (op === '$gte' && !(v >= x)) return false;
        if (op === '$exists' && (v !== undefined) !== x) return false;
        if (!['$in', '$nin', '$ne', '$lte', '$lt', '$gt', '$gte', '$exists'].includes(op)) throw new Error('假 DB 不支援 ' + op);
      }
    } else if (cond === null ? v != null : v !== cond) return false;
  }
  return true;
}
export function makeDb(seed = {}, opt = {}) {
  const data = {}; const calls = [];
  const coll = (name) => {
    data[name] = data[name] || [];
    const arr = () => data[name];
    const sortBy = (list, spec) => { const ks = Object.entries(spec); return list.sort((x, y) => { for (const [k, d] of ks) { const c = (x[k] > y[k] ? 1 : x[k] < y[k] ? -1 : 0) * d; if (c) return c; } return 0; }); };   // ⭐v6.753 多鍵排序照真的 MongoDB
    const hook = async (op, f, phase, upd) => { if (opt.fault) await opt.fault(name, op, f, phase || 'before', upd); };
    return {
      async findOne(f, o) { calls.push(name + '.findOne'); await hook('findOne', f); let l = arr().filter((d) => matchOne(d, f)); if (o && o.sort) l = sortBy(l, o.sort); const out = l[0] ? structuredClone(l[0]) : null; await hook('findOne', f, 'after'); return out; },
      find(f) {
        calls.push(name + '.find');
        let l = arr().filter((d) => matchOne(d, f)); let lim = Infinity;
        const cur = { sort(s) { l = sortBy(l, s); return cur; }, limit(n) { lim = n; return cur; }, async toArray() { await hook('find', f); return structuredClone(l.slice(0, lim)); } };
        return cur;
      },
      async insertOne(doc) { calls.push(name + '.insertOne'); await hook('insertOne', doc); if (arr().some((d) => d._id === doc._id)) { const e = new Error('dup'); e.code = 11000; throw e; } arr().push(structuredClone(doc)); await hook('insertOne', doc, 'after'); return {}; },
      async updateOne(f, upd, o) {
        calls.push(name + '.updateOne');
        await hook('updateOne', f, 'before', upd);
        let d = arr().find((x) => matchOne(x, f));
        if (!d) { if (!(o && o.upsert)) { await hook('updateOne', f, 'miss', upd); return { matchedCount: 0 }; } d = { _id: f._id }; arr().push(d); Object.assign(d, structuredClone(upd.$setOnInsert || {})); }
        for (const [k, v] of Object.entries(structuredClone(upd.$set || {}))) {
          if (k.includes('.')) { const ks = k.split('.'); let o2 = d; for (const kk of ks.slice(0, -1)) { o2[kk] = o2[kk] && typeof o2[kk] === 'object' ? o2[kk] : {}; o2 = o2[kk]; } o2[ks[ks.length - 1]] = v; }
          else d[k] = v;
        }
        for (const [k, n] of Object.entries(upd.$inc || {})) d[k] = (d[k] || 0) + n;
        for (const [k, n] of Object.entries(upd.$max || {})) if (d[k] == null || n > d[k]) d[k] = n;   // ⭐v6.767
        for (const [k, x] of Object.entries(upd.$addToSet || {})) { d[k] = Array.isArray(d[k]) ? d[k] : []; if (!d[k].includes(x)) d[k].push(x); }
        for (const [k, x] of Object.entries(upd.$pull || {})) { if (Array.isArray(d[k])) d[k] = d[k].filter((y) => y !== x); }
        // ⭐v6.712 $push（含 $each／$slice）：刪除賽季的紀錄用
        for (const [k, x] of Object.entries(upd.$push || {})) { d[k] = Array.isArray(d[k]) ? d[k] : []; const add = x && x.$each ? x.$each : [x]; d[k].push(...structuredClone(add)); if (x && Number.isInteger(x.$slice)) d[k] = x.$slice < 0 ? d[k].slice(x.$slice) : d[k].slice(0, x.$slice); }
        await hook('updateOne', f, 'after', upd);
        return { matchedCount: 1 };
      },
      // ⭐v6.746 updateMany（只支援 $set）
      async updateMany(f, upd) { calls.push(name + '.updateMany'); await hook('updateMany', f, 'before', upd); const l = arr().filter((d) => matchOne(d, f)); for (const d of l) Object.assign(d, structuredClone(upd.$set || {})); return { matchedCount: l.length }; },
      // ⭐v6.712 刪除（刪除賽季用）
      async deleteMany(f) { calls.push(name + '.deleteMany'); await hook('deleteMany', f); const before = arr().length; data[name] = arr().filter((d) => !matchOne(d, f)); await hook('deleteMany', f, 'after'); return { deletedCount: before - data[name].length }; },
      async deleteOne(f) { calls.push(name + '.deleteOne'); await hook('deleteOne', f); const i = arr().findIndex((d) => matchOne(d, f)); if (i >= 0) arr().splice(i, 1); await hook('deleteOne', f, 'after'); return { deletedCount: i >= 0 ? 1 : 0 }; },
      async countDocuments(f, o) { calls.push(name + '.countDocuments'); return 0; },
      // ⭐v6.699 opt.indexGate：可暫停的建索引替身（驗證依賴查詢真的等到索引建好才發）
      createIndex(k, o) { calls.push(name + '.createIndex'); return opt.indexGate ? opt.indexGate.then(() => o && o.name) : Promise.resolve(o && o.name); },
    };
  };
  for (const [k, v] of Object.entries(seed)) data[k] = structuredClone(v);
  return { db: { collection: coll }, data, calls };
}
export function makeApp() {
  const routes = {};
  const stack = [{ route: { path: '/__first' }, handle: () => {} }];
  const reg = (m) => (p, ...h) => { routes[m + ' ' + p] = h[h.length - 1]; stack.push({ route: { path: p }, handle: h[h.length - 1] }); };
  const uses = [];
  const app = { get: reg('GET'), post: reg('POST'), use: (fn) => { uses.push(fn); stack.push({ handle: fn }); }, locals: {}, _router: { stack } };
  return { app, routes, uses, stack };
}
export const DECK = [{ cardId: '1', count: 60 }];
const QUIET = { log() {}, warn() {}, error() {} };
export const NOW = Date.now();
export const CFG_OPEN = { _id: 'main', config: { enabled: true, windows: [{ days: [0, 1, 2, 3, 4, 5, 6], start: '00:00', end: '00:00' }] } };
export const SEASON = { _id: 's1', name: '第一季', startAt: NOW - 86400000, endAt: NOW + 86400000 * 30, endedEarly: false };
export const U = (n) => ({ uid: 'u' + n, email: 'p' + n + '@x.com' });
export const ADMIN = { uid: 'ad', email: 'admin@x.com' };
export const P = (n, rating, extra = {}) => ({ _id: 's1__p' + n + '@x.com', seasonId: 's1', email: 'p' + n + '@x.com', rating, rd: 80, vol: 0.06, games: 20, wins: 10, losses: 10, peakTier: 1, ver: 3, ...extra });
export const base = (extra = {}) => ({ rankedConfig: [CFG_OPEN], rankedSeasons: [SEASON], ...extra });
export const ROOM = (over = {}, st = {}) => ({ _id: 'RK12', status: 'ended', createdAt: 111, updatedAt: NOW,
  seats: [{ uid: 'x1', email: 'p1@x.com' }, { uid: 'x2', email: 'p2@x.com' }], ...over,
  gameState: { id: 'g1', phase: 'game-over', winner: 0, turn: 6, winReason: '拿完獎賞卡', setupDone: [true, true], ...st } });
export const PAIRING = (over = {}) => ({ _id: 'pr1', seasonId: 's1', roomCode: 'RK12', roomCreatedAt: 111, status: 'playing', createdAt: NOW - 60000,
  gameId: 'g1', seatEmails: ['p1@x.com', 'p2@x.com'], a: { email: 'p1@x.com' }, b: { email: 'p2@x.com' }, ...over });
export const pl = (L, e) => (L.data.rankedPlayers || []).find((p) => p.email === e);

/** 把 v190／v191（可選 v185）區塊載入實跑。src：要測的 server patch 全文。 */
export function loadRanked(src, seed = {}, opt = {}) {
  const b190 = block(src, 'v190-ranked', 15000), b191 = block(src, 'v191-ranked-queue', 8000);
  const M = makeDb(seed, opt);
  const { app, routes, uses, stack } = makeApp();
  const timers = [];
  let who = null;
  const fa = src.indexOf('    const PROF_FRAME_CATALOG = [');
  const fb = src.indexOf('\n', src.indexOf('    const PROF_VALID_FRAMES = new Set('));
  const PROF_VALID_FRAMES = new Function(src.slice(fa, fb) + '\nreturn PROF_VALID_FRAMES;')();
  const names = ['_rqTryPair', '_rqQueue', '_rqMatches', '_rqSweep', '_rkApplyResult', '_rkSettlePairing', '_rqByUid', '_rkResumeMatch',
    '_rkResolveConflict', '_rkRooms', '_rkBindWatch', '_rkRoomsPut', '_rqRoomDone', '_cmQueue', '_cmByUid', '_rkLockFirstGame', '_rkVoidPending', '_rqFlushVoids'];
  const expose = '\nreturn {' + names.map((n) => n + ': typeof ' + n + " === 'undefined' ? undefined : " + n).join(', ')
    + ', __setPairAt: (t) => { try { _rqPairAt = t; } catch (e) {} }, __pairAt: () => { try { return _rqPairAt; } catch (e) { return null; } }'
    + ', __seasonReset: () => { _rkSeasonCache.at = 0; }, __cfgAge: () => { _rkCfgAt = 0; } };';
  let api;
  const ident = opt.identity || (async () => who);
  const isAdm = (id) => !!id && id.email === 'admin@x.com';
  // ⚠ 假計時器：只記下、永遠不回呼。本版原始碼裡有兩處會等 setTimeout：外框重驗的批間延遲、季末結算（_rkStandingsRows 的 pauseMs）的批間延遲；
  //   用這支載入器跑「超過一批」的那兩種情境會卡住 ⇒ 改用 scripts/lib/ranked-player-harness-v6743.mjs（它傳真的 setTimeout）。
  const tm = (...a) => { timers.push(a); return 0; };
  if (opt.with185) {
    const b185 = block(src, 'v185-casual-automatch', 6000);
    const fn = new Function('app', 'db', 'tournIdentity', 'isTournAdmin', 'setInterval', 'setTimeout', 'PROF_VALID_FRAMES', 'tournDeckIssue', 'FR_COLL', 'console', 'Date',
      flowSrc(src) + b185 + b190 + b191 + expose);
    api = fn(app, M.db, ident, isAdm, tm, tm, PROF_VALID_FRAMES, () => null, 'friends', QUIET, opt.Date || Date);
  } else {
    const ns = "function _cmNick(s) { const t = String(s == null ? '' : s).trim().slice(0, 24); return t || '玩家'; }\n";
    const fn = new Function('app', 'db', 'tournIdentity', 'isTournAdmin', 'setInterval', 'setTimeout', 'PROF_VALID_FRAMES',
      'tournDeckIssue', '_cmQueue', '_cmByUid', 'console', flowSrc(src) + ns + b190 + b191 + expose);
    api = fn(app, M.db, ident, isAdm, tm, tm, PROF_VALID_FRAMES, () => null, new Map(), new Map(), QUIET);
  }
  const callAs = async (u, key, body = {}, ip = '1.1.1.1', extraIdent = {}) => {
    who = u ? { uid: u.uid, email: u.email, verified: true, emailVerified: true, ...extraIdent } : { error: '需要登入', code: 401 };
    const res = { code: 200, body: null, status(n) { this.code = n; return this; }, json(o) { this.body = o; return this; } };
    if (!routes[key]) throw new Error('沒有這條路由：' + key);
    await routes[key]({ body, headers: { authorization: 'Bearer x', 'cf-connecting-ip': ip } }, res);
    return res;
  };
  /** 模擬一次房間 PUT：經過所有 app.use 掛勾；replaceBody：模擬差分中介層在核心 PUT 之前把 req.body 改寫成全量。 */
  const roomPut = async (code, body, statusCode = 200, replaceBody = null) => {
    const fins = [];
    const res = { statusCode, on(ev, cb) { if (ev === 'finish') fins.push(cb); return this; } };
    const req = { method: 'PUT', originalUrl: '/api/rooms/' + code, url: '/api/rooms/' + code, body };
    let nexts = 0;
    for (const l of stack) if (!l.route && typeof l.handle === 'function') l.handle(req, res, () => { nexts++; });
    if (replaceBody) req.body = replaceBody;
    for (const f of fins) f();
    for (let i = 0; i < 30; i++) await tick();
    return { fins: fins.length, nexts };
  };
  const seedRooms = () => { for (const p of M.data.rankedPairings || []) if (api._rkRoomsPut) api._rkRoomsPut(p); };
  return { api, routes, uses, stack, app, ...M, timers, callAs, roomPut, seedRooms };
}
