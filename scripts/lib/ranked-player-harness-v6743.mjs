// 積分賽玩家端（v6.743 起：排行榜、最近 20 場、選戴外框）的伺服器載入器。
//   原本寫在 test-v6743-ranked-player-pages.mjs 裡；v6.744 的守衛也要用 ⇒ 抽到這裡（同一份，不抄第二份）。
//   把 v190／v191 區塊連同名片區塊的幾支 helper（從原始碼抽出）載入實跑。
import { flowSrc } from './match-flow-src.mjs';   // ⭐v6.753
import { block, makeDb, makeApp } from './ranked-harness-v6698.mjs';

export function fnSrc(src, head) {
  const a = src.indexOf(head);
  if (a < 0) throw new Error('找不到 ' + head);
  let i = src.indexOf('{', a), depth = 0;
  for (; i < src.length; i++) { const c = src[i]; if (c === '{') depth++; else if (c === '}') { depth--; if (depth === 0) break; } }
  return src.slice(a, i + 1);
}
export function profHelpers(src) {
  const fa = src.indexOf('    const PROF_FRAME_CATALOG = [');
  const fb = src.indexOf('\n', src.indexOf('    const PROF_VALID_FRAMES = new Set('));
  const cat = src.slice(fa, fb);
  const adminOf = src.includes('function _profAdminFrameOf(') ? fnSrc(src, 'function _profAdminFrameOf(') : 'function _profAdminFrameOf(d) { return _profClampFrame(d && d.avatarFrame); }';
  const hw = src.slice(src.indexOf('    const PROF_CARD_HW = '), src.indexOf('\n', src.indexOf('    const PROF_CARD_HW = ')));
  return cat + '\n' + hw + '\n' + fnSrc(src, 'function _profClampFrame(') + '\n' + fnSrc(src, 'function _profClampCrop(') + '\n' + adminOf + '\n';
}
export const QUIET = { log() {}, warn() {}, error() {} };
/**
 * src：要測的 server patch 全文；seed：假 DB 初始資料；
 * opt：makeDb 的選項（fault…）＋ Date（假時鐘）＋ wrapDb（換掉某些集合的方法，例如讓建索引失敗）＋ console。
 */
export function load(src, seed = {}, opt = {}) {
  const b190 = block(src, 'v190-ranked', 15000), b191 = block(src, 'v191-ranked-queue', 8000);
  const M = makeDb(seed, opt);
  const db = opt.wrapDb ? opt.wrapDb(M.db) : M.db;
  const { app, routes } = makeApp();
  let who = null;
  const ns = "function _cmNick(s) { const t = String(s == null ? '' : s).trim().slice(0, 24); return t || '玩家'; }\n";
  const helpers = profHelpers(src);
  const fn = new Function('app', 'db', 'tournIdentity', 'isTournAdmin', 'setInterval', 'setTimeout', 'tournDeckIssue', '_cmQueue', '_cmByUid', 'console', 'Date', 'PROF_COLL',
    helpers + flowSrc(src) + ns + b190 + b191 + '\nreturn { _rkApplyResult: typeof _rkApplyResult === "undefined" ? undefined : _rkApplyResult, _rkGetConfig: typeof _rkGetConfig === "undefined" ? undefined : _rkGetConfig, _rkDayKey: typeof _rkDayKey === "undefined" ? undefined : _rkDayKey, _rkStandingsRows: typeof _rkStandingsRows === "undefined" ? undefined : _rkStandingsRows, ' + ['_rkRewardSweep', '_rkRewardScan', '_rkRewardApply', '_rkSettleSeason', '_rkRevalidateFrames', '_rkDropIfLocked', '_rkPeakMark', '_rqMatches', '_rqQueue', '_rqFled', '_rkSettlePairing'].map((n) => n + ': typeof ' + n + ' === "undefined" ? undefined : ' + n + ', ').join('') + '__seasonReset: () => { _rkSeasonCache.at = 0; } };');
  const DateX = opt.Date || Date;
  // setTimeout：v190／v191 裡只有 v6.744 外框重驗的批間延遲用到 ⇒ 給真的（opt.setTimeout 可換）；setInterval 一律不排
  const api = fn(app, db, async () => who, (id) => !!id && id.email === 'admin@x.com', () => 0, opt.setTimeout || setTimeout, () => null, new Map(), new Map(), opt.console || QUIET, DateX, 'playerProfiles');
  const call = async (u, method, path, { body = {}, query = {}, auth = true } = {}) => {
    who = u ? { uid: u.uid, email: u.email, verified: true, emailVerified: true } : { error: '需要登入', code: 401 };
    const res = { code: 200, body: null, status(n) { this.code = n; return this; }, json(o) { this.body = o; return this; }, headers: {}, set(k, v) { this.headers[k] = v; return this; } };
    const h = routes[method + ' ' + path];
    if (!h) { const e = new Error('沒有這條路由：' + method + ' ' + path); e.noRoute = true; throw e; }
    await h({ body, query, headers: auth && u ? { authorization: 'Bearer x' } : {} }, res);
    return res;
  };
  return { ...M, routes, api, call, locals: app.locals };
}
export const ME = { uid: 'u1', email: 'p1@x.com' };
export const ADMIN = { uid: 'ad', email: 'admin@x.com' };
export const noEmail = (o) => { if (JSON.stringify(o).includes('@')) throw new Error('回應含 email：' + JSON.stringify(o).slice(0, 200)); };
/** 讓背景工作（外框重驗等）跑完：連續讓出事件迴圈。 */
export const settle = async (n = 40) => { for (let i = 0; i < n; i++) await new Promise((res) => setImmediate(res)); };
