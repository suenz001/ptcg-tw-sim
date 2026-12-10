#!/usr/bin/env node
// v6.710（server v2.00／admin v1.95）Firestore 讀取降載守衛。
//   ① 回饋統計只走 count()（未回覆數＝總數 − count(reply > '')，涵蓋缺 reply 欄位的舊文件），不再整批讀文件。
//   ② 意見回饋明細改游標分頁：一頁只讀「頁大小＋1」份文件（翻頁另加 1 次讀游標），翻完全部與舊版逐筆相同。
//   ③ 伺服器卡牌政策：每分鐘 get() 改成單一文件監聽；計時器只檢查監聽在不在（0 次讀取）；
//      出錯維持最後有效政策、下一輪重建；啟動最多等 5 秒；firebase-admin 未就緒時不建、就緒後補建。
//   ④ admin 頁：意見回饋游標翻頁（下一頁／上一頁／回覆後重讀同一頁），舊伺服器照舊在瀏覽器分頁。
//   假 Firestore 依官方計費口徑計數：查詢回 N 份＝N 次（0 份也算 1 次）、單文件 get 1 次、
//   count() 每 1,000 個索引項目 1 次（至少 1 次）、監聽建立時 1 次＋每次變更 1 次。
//   --src-base：用 v6.709（a9b93965）的伺服器與 admin 頁跑同一批案例（HEAD-FAIL），逐條列出紅了哪幾條。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SERVER = 'oracle-admin/server_admin_patch.js';
const ADMIN_HTML = 'oracle-admin/admin.html';
const BASE_SHA = 'a9b93965';   // v6.709
const headFail = process.argv.includes('--src-base');
let SRV, HTML;
if (headFail) {
  const s = readBaseBlob(ROOT, BASE_SHA, SERVER), h = readBaseBlob(ROOT, BASE_SHA, ADMIN_HTML);
  if (!s.ok || !h.ok) { shallowSkip('v6.710 HEAD-FAIL', '缺 v6.709 的 Git 物件'); process.exit(0); }
  SRV = s.out; HTML = h.out;
} else {
  SRV = readFileSync(join(ROOT, SERVER), 'utf8'); HTML = readFileSync(join(ROOT, ADMIN_HTML), 'utf8');
}
SRV = normEol(SRV); HTML = normEol(HTML);

let pass = 0, fail = 0;
const failed = [];
async function T(name, fn) {
  try { await fn(); pass++; console.log('  PASS', name); }
  catch (e) { fail++; failed.push(name.split(' ')[0]); console.log('  FAIL', name, '::', String(e && e.message).split('\n')[0]); }
}
function between(src, a, b) {
  const i = src.indexOf(a);
  assert.ok(i >= 0, '找不到區塊開頭：' + a);
  const j = src.indexOf(b, i);
  assert.ok(j > i, '找不到區塊結尾：' + b);
  return src.slice(i, j + b.length);
}
/** 大括號配對抽出 app.xxx('路徑', … async (req, res) => { … }) 的 handler 本體 */
function routeHandler(src, head) {
  const i = src.indexOf(head);
  assert.ok(i >= 0, '找不到路由：' + head);
  const a = src.indexOf('async (req, res) => {', i);
  assert.ok(a > i && a - i < 300, '路由形狀變了：' + head);
  let k = src.indexOf('{', a), depth = 0;
  for (; k < src.length; k++) { const c = src[k]; if (c === '{') depth++; else if (c === '}') { depth--; if (depth === 0) break; } }
  return src.slice(a, k + 1);
}

// ═════════════════════════ 假 Firestore（Admin SDK 形狀） ═════════════════════════
class Ts { constructor(ms) { this.ms = ms; } toMillis() { return this.ms; } }
// tsToMillis 從伺服器原始碼抽出真函式（審查 P3-6：不在守衛裡另寫一份）
const tsToMillis = new Function('return ' + (() => { const i = SRV.indexOf('  function tsToMillis(v) {'); assert.ok(i > 0, '找不到 tsToMillis');
  const rest = SRV.slice(i), m = /\r?\n  \}\r?\n/.exec(rest); assert.ok(m, '找不到 tsToMillis 結尾');
  return rest.slice(0, m.index + m[0].length); })())();
const adminNs = { firestore: { Timestamp: { fromMillis: (ms) => new Ts(ms) }, FieldValue: { serverTimestamp: () => new Ts(Date.now()) } } };

/** Firestore 的型別排序鍵：[型別名次, 值] */
function typedKey(v) {
  if (v === null) return [0, 0];   // null 也算欄位存在：降冪排在最後
  if (typeof v === 'number') return [2, v];
  if (v instanceof Ts) return [3, v.ms];
  if (typeof v === 'string') return [4, v];
  if (typeof v === 'object') return [9, JSON.stringify(v)];
  return [1, String(v)];
}
function mkFirestore(collections) {
  const meter = { reads: 0, docGets: 0, queryGets: 0, counts: 0, maxDocsPerQuery: 0, writes: 0 };
  const cmpVal = (v, op, x) => {
    if (x instanceof Ts) { if (!(v instanceof Ts)) return false; v = v.ms; x = x.ms; }
    else if (typeof v !== typeof x || v == null) return false;   // Firestore：不同型別不在同一個範圍裡；缺欄位不在索引裡
    if (op === '>') return v > x; if (op === '==') return v === x; throw new Error('假 Firestore 不支援 ' + op);
  };
  function query(name, st) {
    const rows = () => {
      let r = (collections[name] || []).map((d) => ({ id: d._id, data: d }));
      for (const [f, op, x] of st.where) r = r.filter((d) => cmpVal(d.data[f], op, x));
      if (st.order) {
        const [f, dir] = st.order;
        // Firestore 依型別排序（升冪：數字 < 時間 < 字串 < … < map）；缺欄位的文件不在結果裡
        r = r.filter((d) => d.data[f] !== undefined);
        const cmpTuple = (a, b) => { const ka = typedKey(a.v), kb = typedKey(b.v);
          return (ka[0] - kb[0]) || (ka[1] < kb[1] ? -1 : ka[1] > kb[1] ? 1 : 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); };
        r.sort((p, q) => cmpTuple({ v: q.data[f], id: q.id }, { v: p.data[f], id: p.id }));   // 降冪（id 跟著降冪）
        if (dir !== 'desc') throw new Error('假 Firestore 只做 desc');
        if (st.after) {
          const A = st.after;
          if (A instanceof Ts) r = r.filter((d) => { const k = typedKey(d.data[f]), ka = typedKey(A); return k[0] < ka[0] || (k[0] === ka[0] && k[1] < ka[1]); });
          else { const av = { v: A.data()[f], id: A.id }; r = r.filter((d) => cmpTuple({ v: d.data[f], id: d.id }, av) < 0); }
        }
      } else if (st.after) throw new Error('startAfter 需要 orderBy');
      if (st.limit != null) r = r.slice(0, st.limit);
      return r;
    };
    const snapDoc = (d) => ({ id: d.id, exists: true, data: () => d.data });
    return {
      where: (f, op, x) => query(name, { ...st, where: [...st.where, [f, op, x]] }),
      orderBy: (f, dir = 'asc') => query(name, { ...st, order: [f, dir] }),
      startAfter: (x) => query(name, { ...st, after: x }),
      limit: (n) => query(name, { ...st, limit: n }),
      count: () => ({ get: async () => { const n = rows().length; meter.counts++; meter.reads += Math.max(1, Math.ceil(n / 1000)); return { data: () => ({ count: n }) }; } }),
      get: async () => { const r = rows(); meter.queryGets++; meter.reads += Math.max(1, r.length); meter.maxDocsPerQuery = Math.max(meter.maxDocsPerQuery, r.length); return { docs: r.map(snapDoc), size: r.length }; },
      doc: (id) => ({
        get: async () => { meter.docGets++; meter.reads += 1; const d = (collections[name] || []).find((x) => x._id === id); return d ? { id, exists: true, data: () => d } : { id, exists: false, data: () => undefined }; },
        update: async (o) => { meter.writes++; const d = (collections[name] || []).find((x) => x._id === id); if (!d) throw new Error('NOT_FOUND'); Object.assign(d, o); },
        delete: async () => { meter.writes++; collections[name] = (collections[name] || []).filter((x) => x._id !== id); },
      }),
    };
  }
  return { meter, collection: (name) => query(name, { where: [], order: null, after: null, limit: null }) };
}

const NOW = Date.UTC(2026, 11, 9, 9, 0, 0);

/** 137 則：各種「未回覆」形狀（缺欄位、null、空字串）與已回覆；兩則同一毫秒；一則沒有 createdAt。 */
function mkFeedbacks() {
  const out = [];
  for (let i = 0; i < 137; i++) {
    const d = { _id: 'fb' + String(i).padStart(3, '0'), content: '意見' + i, uid: 'u' + (i % 9), createdAt: new Ts(NOW - i * 3600000) };
    if (i % 4 === 0) d.reply = '已回覆' + i;
    else if (i % 4 === 1) d.reply = null;
    else if (i % 4 === 2) d.reply = '';
    // i % 4 === 3：沒有 reply 欄位（舊文件）
    out.push(d);
  }
  out[50].createdAt = new Ts(out[49].createdAt.ms);   // 同一毫秒
  out.push({ _id: 'fbNoTime', content: '沒有時間的舊文件', uid: 'u1', reply: null });
  // 玩家夾帶的非時間 createdAt（rules 補上前可能存在）：降冪排序排在所有時間之前
  out.push({ _id: 'fbStrTime', content: '字串時間', uid: 'u2', createdAt: 'zzz' });
  out.push({ _id: 'fbNullTime', content: 'createdAt 是 null', uid: 'u3', createdAt: null });   // 真實 Firestore：在列表裡、排最後
  return out;
}
/** 新口徑：全部文件裡 reply 不是非空字串的筆數（含缺 createdAt 的文件；與舊列表口徑的差異見 A9） */
const unrepliedTruth = (arr) => arr.filter((d) => !(typeof d.reply === 'string' && d.reply !== '')).length;
/** 舊列表口徑：有 createdAt 的文件裡 !d.reply 的筆數 */
const unrepliedOldList = (arr) => arr.filter((d) => d.createdAt !== undefined && !d.reply).length;
const listedTruth = (arr) => [...arr.filter((d) => typeof d.createdAt === 'string').sort((p, q) => (q.createdAt < p.createdAt ? -1 : 1)).map((d) => d._id)]
  .concat(listedTruthTs(arr), arr.filter((d) => d.createdAt === null).map((d) => d._id).sort().reverse());
const listedTruthTs = (arr) => arr.filter((d) => d.createdAt instanceof Ts)
  .sort((p, q) => (q.createdAt.ms - p.createdAt.ms) || (q._id < p._id ? -1 : 1)).map((d) => d._id);
const mkRes = () => ({ code: 200, body: null, status(n) { this.code = n; return this; }, json(o) { this.body = o; return this; } });

// ═════════════════════════ ① ② 伺服器：回饋 ═════════════════════════
function loadFeedbackServer(fbs) {
  const fs = mkFirestore({ feedbacks: fbs });
  const block = between(SRV, '  // >>> v200-feedback-paging', '  // <<< v200-feedback-paging');
  const listH = routeHandler(SRV, "app.get('/api/admin/firebase/feedback', requireFirebaseAdmin, requireFb,");
  const replyH = routeHandler(SRV, "app.put('/api/admin/firebase/feedbacks/:id/reply', requireFirebaseAdmin, requireFb,");
  const delH = routeHandler(SRV, "app.delete('/api/admin/firebase/feedbacks/:id', requireFirebaseAdmin, requireFb,");
  const statsBlk = between(SRV, '        // feedback 統計\n', '        } catch (e) { feedback = { enabled: true, error: e.message }; }');
  const mod = new Function('adminDb', 'admin', 'tsToMillis', '"use strict";\n' + block
    + '\nconst listHandler = ' + listH + ';\nconst replyHandler = ' + replyH + ';\nconst deleteHandler = ' + delH + ';'
    + '\nasync function statsFeedback(h24) { let feedback = { enabled: false };\n' + statsBlk + '\n return feedback; }'
    + '\nreturn { feedbackCounts, feedbackPage, listHandler, replyHandler, deleteHandler, statsFeedback };')(fs, adminNs, tsToMillis);
  return { fs, ...mod };
}

console.log('【A】伺服器：回饋統計與分頁');
await T('A1 ★總覽統計：未回覆數涵蓋缺 reply 欄位／null／空字串，且只用 count()（0 份文件被讀）', async () => {
  const fbs = mkFeedbacks();
  const x = loadFeedbackServer(fbs);
  const out = await x.statsFeedback(NOW - 86400000);
  assert.equal(out.total, fbs.length, '總數');
  assert.equal(out.unreplied, unrepliedTruth(fbs), '未回覆數（新口徑：reply 不是非空字串）');
  assert.equal(out.new24h, fbs.filter((d) => d.createdAt instanceof Ts && d.createdAt.ms > NOW - 86400000).length, '24 小時新增');
  assert.equal(x.fs.meter.queryGets + x.fs.meter.docGets, 0, '總覽不可以讀文件（舊版會整批讀最多 2,000 份）');
  assert.ok(x.fs.meter.reads <= 3, '總覽讀取次數應 ≤ 3，實得 ' + x.fs.meter.reads);
});
await T('A2 ★總覽統計 1 萬則時讀取仍是個位數（count() 依 1,000 個索引項目計）', async () => {
  const big = Array.from({ length: 10000 }, (_, i) => ({ _id: 'b' + i, content: 'x', createdAt: new Ts(NOW - i * 1000), ...(i % 3 ? {} : { reply: 'ok' }) }));
  const x = loadFeedbackServer(big);
  const out = await x.statsFeedback(NOW - 86400000);
  assert.equal(out.unreplied, unrepliedTruth(big));
  assert.ok(x.fs.meter.reads <= 30, '讀取 ' + x.fs.meter.reads);
  assert.equal(x.fs.meter.maxDocsPerQuery, 0);
});
await T('A3 ★明細分頁：一頁一頁翻到底＝舊版整批列表（順序相同、不重複、不漏），每次查詢最多讀頁大小＋1 份', async () => {
  const fbs = mkFeedbacks();
  const x = loadFeedbackServer(fbs);
  const seen = []; let q = { pageSize: '10' }, pages = 0, firstCounts = null;
  for (;;) {
    const r = mkRes(); await x.listHandler({ query: q }, r);
    assert.equal(r.code, 200, JSON.stringify(r.body));
    if (pages === 0) firstCounts = r.body.counts;
    seen.push(...r.body.feedback.map((f) => f.id)); pages++;
    assert.ok(r.body.feedback.length <= 10);
    if (!r.body.hasMore) break;
    q = { pageSize: '10', afterId: r.body.next.id, afterAt: String(r.body.next.at) };
    assert.ok(pages < 40, '翻不完');
  }
  assert.deepEqual(seen, listedTruth(fbs), '翻完的結果與舊版整批列表不同');
  assert.equal(pages, 14);
  assert.ok(x.fs.meter.maxDocsPerQuery <= 11, '單次查詢讀了 ' + x.fs.meter.maxDocsPerQuery + ' 份');
  assert.deepEqual(firstCounts, { total: fbs.length, unreplied: unrepliedTruth(fbs) }, '第一頁要帶總數與未回覆數');
  // 每頁讀取：11 份（最後一頁較少）＋游標 1 ＋（第一頁）count 2
  assert.ok(x.fs.meter.reads <= 14 * 12 + 2, '總讀取 ' + x.fs.meter.reads);
});
await T('A4 ★欄位映射與舊版相同（createdAt／repliedAt 轉毫秒、其餘欄位原樣）', async () => {
  const fbs = mkFeedbacks(); fbs[0].repliedAt = new Ts(NOW - 5); fbs[0].repliedBy = 'a@x.com';
  const x = loadFeedbackServer(fbs);
  const r = mkRes(); await x.listHandler({ query: {} }, r);
  const f = r.body.feedback.find((d) => d.id === 'fb000');
  assert.ok(f, '第一頁沒有 fb000');
  assert.equal(f.createdAt, NOW); assert.equal(f.repliedAt, NOW - 5);
  assert.equal(f.reply, '已回覆0'); assert.equal(f.repliedBy, 'a@x.com'); assert.equal(f.content, '意見0'); assert.equal(f.updatedAt, undefined);
  assert.equal(r.body.feedback[0].id, 'fbStrTime', '字串時間依 Firestore 型別排序排在最前');
  assert.equal(r.body.feedback.length, 10, '沒帶 pageSize 預設 10');
  assert.equal(r.body.truncated, true, '舊後台頁面要看到「不是全部」');
});
await T('A5 游標那一筆剛被刪除 ⇒ 改用它的時間接續，不報錯也不從頭重複', async () => {
  const fbs = mkFeedbacks();
  const x = loadFeedbackServer(fbs);
  const r1 = mkRes(); await x.listHandler({ query: { pageSize: '10' } }, r1);
  const next = r1.body.next;
  const del = mkRes(); await x.deleteHandler({ params: { id: next.id }, adminUser: { email: 'a@x.com' } }, del);
  assert.deepEqual(del.body, { ok: true });
  const r2 = mkRes(); await x.listHandler({ query: { pageSize: '10', afterId: next.id, afterAt: String(next.at) } }, r2);
  assert.equal(r2.code, 200);
  const truth = listedTruth(fbs);
  assert.deepEqual(r2.body.feedback.map((f) => f.id), truth.slice(10, 20), '刪掉的那筆之後應接續原本的第 11～20 筆');
});
await T('A6 不合法的分頁參數回 400；頁大小上限 50', async () => {
  const x = loadFeedbackServer(mkFeedbacks());
  for (const q of [{ afterId: 'a/b', afterAt: '1' }, { afterId: 'x'.repeat(201), afterAt: '1' }]) {
    const r = mkRes(); await x.listHandler({ query: q }, r); assert.equal(r.code, 400, JSON.stringify(q));
  }
  const r = mkRes(); await x.listHandler({ query: { pageSize: '999' } }, r);
  assert.equal(r.body.feedback.length, 50); assert.ok(x.fs.meter.maxDocsPerQuery <= 51);
});
await T('A7 回覆／刪除照舊寫入，之後重讀同一頁立刻看得到（沒有舊快取擋著）', async () => {
  const fbs = mkFeedbacks();
  const x = loadFeedbackServer(fbs);
  const r0 = mkRes(); await x.listHandler({ query: { pageSize: '10' } }, r0);
  const target = r0.body.feedback.find((f) => !f.reply);
  const rr = mkRes(); await x.replyHandler({ params: { id: target.id }, body: { reply: '  謝謝回報  ' }, adminUser: { email: 'a@x.com' } }, rr);
  assert.deepEqual(rr.body, { ok: true });
  const r1 = mkRes(); await x.listHandler({ query: { pageSize: '10' } }, r1);
  const after = r1.body.feedback.find((f) => f.id === target.id);
  assert.equal(after.reply, '謝謝回報'); assert.equal(after.repliedBy, 'a@x.com');
  assert.equal(r1.body.counts.unreplied, r0.body.counts.unreplied - 1, '未回覆數要立刻減 1');
  const bad = mkRes(); await x.replyHandler({ params: { id: target.id }, body: { reply: '   ' }, adminUser: { email: 'a@x.com' } }, bad);
  assert.equal(bad.code, 400);
});
await T('A9 口徑差異寫明：沒有 createdAt 的文件與非字串 reply，新統計算未回覆、舊列表不算', async () => {
  const fbs = mkFeedbacks(); fbs.push({ _id: 'fbBool', content: 'x', createdAt: new Ts(NOW - 1), reply: true });
  const x = loadFeedbackServer(fbs);
  const out = await x.statsFeedback(NOW - 86400000);
  assert.equal(out.unreplied, unrepliedTruth(fbs));
  assert.equal(out.unreplied - unrepliedOldList(fbs), 2, '差異應恰好是 fbNoTime 與 fbBool 兩筆（fbNullTime 兩邊都算）');
});
await T('A10 ★createdAt 是字串的文件落在頁尾 ⇒ next.at＝null，下一頁照樣讀得到（不卡在第一頁）', async () => {
  const fbs = mkFeedbacks();
  for (let i = 0; i < 9; i++) fbs.push({ _id: 'fbS' + i, content: 's', createdAt: 'yyy' + i });   // 連同 fbStrTime 共 10 筆字串時間 ⇒ 剛好佔滿第一頁
  const x = loadFeedbackServer(fbs);
  const r1 = mkRes(); await x.listHandler({ query: { pageSize: '10' } }, r1);
  assert.equal(r1.body.next.at, null, 'next.at 應為 null');
  const r2 = mkRes(); await x.listHandler({ query: { pageSize: '10', afterId: r1.body.next.id, afterAt: '' } }, r2);
  assert.equal(r2.code, 200, JSON.stringify(r2.body));
  assert.deepEqual(r2.body.feedback.map((f) => f.id), listedTruth(fbs).slice(10, 20));
});
await T('A11 游標那一筆已刪除又沒有時間可接 ⇒ 409（admin 會回第一頁並提示），不是 500', async () => {
  const x = loadFeedbackServer(mkFeedbacks());
  const r = mkRes(); await x.listHandler({ query: { pageSize: '10', afterId: 'gone', afterAt: '' } }, r);
  assert.equal(r.code, 409);
});
await T('A12 ★統計（count）失敗只讓總數變 null，列表照樣回來', async () => {
  const x = loadFeedbackServer(mkFeedbacks());
  const col0 = x.fs.collection;
  x.fs.collection = (n) => { const q = col0(n); return { ...q, count: () => ({ get: async () => { throw new Error('RESOURCE_EXHAUSTED'); } }), where: () => ({ count: () => ({ get: async () => { throw new Error('RESOURCE_EXHAUSTED'); } }) }) }; };
  const r = mkRes(); await x.listHandler({ query: { pageSize: '10' } }, r);
  assert.equal(r.code, 200, JSON.stringify(r.body)); assert.equal(r.body.counts, null); assert.equal(r.body.feedback.length, 10);
});
await T('A13 Firestore 保留的文件 id（. ／ .. ／ __x__）回 400', async () => {
  const x = loadFeedbackServer(mkFeedbacks());
  for (const id of ['.', '..', '__x__']) { const r = mkRes(); await x.listHandler({ query: { afterId: id, afterAt: '1' } }, r); assert.equal(r.code, 400, id); }
});
await T('A14 firestore.rules：送出回饋時 createdAt 必須是伺服器時間、不可夾帶回覆欄位', () => {
  const rd = (rel) => { if (!headFail) return readFileSync(join(ROOT, rel), 'utf8'); const r = readBaseBlob(ROOT, BASE_SHA, rel); assert.ok(r.ok); return r.out; };
  const rules = normEol(rd('firestore.rules'));
  const blk = between(rules, 'match /feedbacks/{feedbackId} {', 'allow update, delete: if isAdmin();');
  for (const k of ['request.resource.data.createdAt == request.time', "!('reply' in request.resource.data)", "!('repliedAt' in request.resource.data)", "!('repliedBy' in request.resource.data)"]) {
    assert.ok(blk.includes(k), '少了 ' + k);
  }
  const page = rd('src/routes/+page.svelte');
  const add = page.slice(page.indexOf("await addDoc(collection(db, 'feedbacks'), {"), page.indexOf("await addDoc(collection(db, 'feedbacks'), {") + 400);
  assert.ok(/createdAt: serverTimestamp\(\)/.test(add) && !/reply/.test(add), '玩家端送出的欄位會被新規則擋下');
});
await T('A8 接線：舊的整批快取函式已移除，總覽與明細都不再呼叫', () => {
  assert.ok(!/getFeedbacksCached|computeFeedbacksAll|invalidateFeedbacksCache/.test(SRV.replace(/^\/\/ === ORACLE ADMIN ENDPOINTS ===.*$/gm, '')), '舊快取還在');
  const stats = between(SRV, "app.get('/api/admin/stats', requireFirebaseAdmin,", "res.json({\n        oracle:");
  assert.ok(/feedbackCounts\(since\)/.test(stats), '總覽沒走 feedbackCounts');
});

// ═════════════════════════ ③ 伺服器：卡牌政策監聽 ═════════════════════════
function mkPolicyEnv(initial) {
  const meter = { reads: 0, gets: 0, listens: 0, unsubs: 0 };
  const listeners = new Set();
  let docData = initial;            // undefined＝文件不存在
  const ready = { v: true };
  const applied = [];
  const TENG = {
    DEFAULT_CARD_POLICY: { allowedMarks: ['H', 'I', 'J'], lockedSets: ['M6a'] },
    cur: { allowedMarks: ['H', 'I', 'J'], lockedSets: ['M6a'] },
    setCardPolicy(p) { if (!Array.isArray(p.allowedMarks) || !p.allowedMarks.length || p.allowedMarks.some((m) => typeof m !== 'string')) return false; this.cur = p; applied.push(p); return true; },
    resetCardPolicy() { this.cur = this.DEFAULT_CARD_POLICY; applied.push('reset'); },
  };
  const snapOf = () => ({ exists: docData !== undefined, data: () => docData });
  const docRef = {
    get: async () => { meter.gets++; meter.reads++; return snapOf(); },
    onSnapshot(onNext, onErr) {
      meter.listens++;
      const L = { onNext, onErr, alive: true };
      listeners.add(L);
      setImmediate(() => { if (L.alive) { meter.reads++; onNext(snapOf()); } });
      return () => { if (L.alive) { L.alive = false; meter.unsubs++; listeners.delete(L); } };
    },
  };
  const fa = { get apps() { return ready.v ? [1] : []; }, firestore: () => ({ collection: (c) => { assert.equal(c, 'config'); return { doc: (d) => { assert.equal(d, 'cardPolicy'); return docRef; } }; } }) };
  const timers = [];
  const clock = { now: NOW };
  const env = {
    clock,
    meter, TENG, applied, ready, timers,
    change(next) { docData = next; for (const L of [...listeners]) if (L.alive) { meter.reads++; L.onNext(snapOf()); } },
    fail(msg) { for (const L of [...listeners]) if (L.alive) { L.alive = false; listeners.delete(L); L.onErr(new Error(msg)); } },
    liveListeners: () => listeners.size,
    tick: async () => { for (const t of timers) await t.fn(); await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r)); },
  };
  env.fa = fa;
  return env;
}
async function loadPolicyBlock(env, { startupTimeoutHook } = {}) {
  const raw = between(SRV, '    // >>> v200-card-policy-watch', '    // <<< v200-card-policy-watch');
  assert.ok(raw.includes("(await import('firebase-admin')).default"), '區塊取 firebase-admin 的方式變了');
  const body = raw.replace("(await import('firebase-admin')).default", '(await __fa())');
  const fakeSetTimeout = (fn, ms) => { if (ms === 5000 && startupTimeoutHook) startupTimeoutHook(fn); else if (ms !== 5000) setTimeout(fn, ms); return { unref() {} }; };
  const fakeSetInterval = (fn, ms) => { env.timers.push({ fn, ms }); return { unref() {} }; };
  const quiet = { log() {}, warn() {} };
  const f = new Function('TENG', '__fa', 'setTimeout', 'setInterval', 'console', 'Date',
    'return (async () => {\n' + body + '\n return { sync: _syncCardPolicy, get live() { return _cpUnsub; } };\n})();');
  return f(env.TENG, async () => env.fa, fakeSetTimeout, fakeSetInterval, quiet, { now: () => env.clock.now });
}
console.log('【B】伺服器：卡牌政策監聽');
await T('B1 ★啟動先套用第一份快照；之後一天 1,440 次計時器 ⇒ 0 次額外讀取、監聽只有一條', async () => {
  const env = mkPolicyEnv({ allowedMarks: ['I', 'J'], lockedSets: [] });
  const m = await loadPolicyBlock(env);
  assert.deepEqual(env.TENG.cur, { allowedMarks: ['I', 'J'], lockedSets: [] }, '啟動後沒套到政策');
  assert.equal(env.timers.length, 1); assert.equal(env.timers[0].ms, 60000);
  const r0 = env.meter.reads;
  for (let i = 0; i < 1440; i++) await env.timers[0].fn();
  assert.equal(env.meter.reads - r0, 0, '計時器還在讀 Firestore');
  assert.equal(env.meter.gets, 0, '不可以再用 get() 輪詢');
  assert.equal(env.meter.listens, 1, '監聽被重複建立');
  assert.ok(m.live, '監聽不在');
});
await T('B2 ★站長改政策 ⇒ 監聽立刻套用（1 次讀取）；內容不合格 ⇒ 維持現值；文件刪除 ⇒ 回預設', async () => {
  const env = mkPolicyEnv({ allowedMarks: ['H', 'I', 'J'], lockedSets: ['M6a'] });
  await loadPolicyBlock(env);
  const r0 = env.meter.reads;
  env.change({ allowedMarks: ['I', 'J'], lockedSets: ['M7'] });
  assert.deepEqual(env.TENG.cur, { allowedMarks: ['I', 'J'], lockedSets: ['M7'] });
  assert.equal(env.meter.reads - r0, 1);
  env.change({ allowedMarks: [], lockedSets: [] });
  assert.deepEqual(env.TENG.cur, { allowedMarks: ['I', 'J'], lockedSets: ['M7'] }, '不合格內容不可以覆蓋');
  env.change({ thumbSource: 'official' });   // 缺欄位 ⇒ 用預設值
  assert.deepEqual(env.TENG.cur.allowedMarks, ['H', 'I', 'J']);
  env.change(undefined);
  assert.equal(env.applied[env.applied.length - 1], 'reset');
});
await T('B3 ★監聽出錯 ⇒ 政策維持最後有效值、監聽清掉；下一輪計時器重建並重新套用', async () => {
  const env = mkPolicyEnv({ allowedMarks: ['I', 'J'], lockedSets: [] });
  const m = await loadPolicyBlock(env);
  env.fail('PERMISSION_DENIED');   // SDK 自己重試不了的錯誤才會叫錯誤回呼
  assert.equal(m.live, null, '出錯後監聽沒清掉');
  assert.deepEqual(env.TENG.cur, { allowedMarks: ['I', 'J'], lockedSets: [] }, '出錯不可以改政策');
  await env.tick();
  assert.ok(m.live, '下一輪沒有重建');
  assert.equal(env.meter.listens, 2); assert.equal(env.liveListeners(), 1, '同時有兩條監聽');
  env.change({ allowedMarks: ['J'], lockedSets: [] });
  assert.deepEqual(env.TENG.cur.allowedMarks, ['J'], '重建後的監聽沒有接上');
});
await T('B4 firebase-admin 啟動時還沒就緒 ⇒ 不卡住、不建監聽；就緒後下一輪補建', async () => {
  const env = mkPolicyEnv({ allowedMarks: ['I', 'J'], lockedSets: [] });
  env.ready.v = false;
  const m = await loadPolicyBlock(env);
  assert.equal(m.live, null); assert.equal(env.meter.reads, 0);
  assert.deepEqual(env.TENG.cur, env.TENG.DEFAULT_CARD_POLICY, '沒讀到之前維持內建值');
  env.ready.v = true;
  await env.tick();
  assert.ok(m.live); assert.deepEqual(env.TENG.cur.allowedMarks, ['I', 'J']);
});
await T('B5 ★Firestore 一直不回第一份快照 ⇒ 啟動最多等 5 秒就放行（不擋錦標賽路由）', async () => {
  between(SRV, '    // >>> v200-card-policy-watch', '    // <<< v200-card-policy-watch');   // 區塊不在就同步紅（不留下沒接住的 Promise）
  const env = mkPolicyEnv({ allowedMarks: ['I', 'J'], lockedSets: [] });
  const ds = env.fa.firestore; let fired = null;
  env.fa.firestore = () => ({ collection: () => ({ doc: () => ({ onSnapshot: () => { env.meter.listens++; return () => {}; } }) }) });
  const p = loadPolicyBlock(env, { startupTimeoutHook: (fn) => { fired = fn; } });
  await new Promise((r) => setImmediate(r));
  assert.ok(fired, '沒有 5 秒的放行計時器');
  let done = false; p.then(() => { done = true; });
  await new Promise((r) => setImmediate(r));
  assert.equal(done, false, '還沒等到快照就放行了（應該等快照或 5 秒）');
  fired();
  await p; assert.equal(env.meter.listens, 1);
  env.fa.firestore = ds;
});
await T('B7 監聽在第一份快照之前就出錯 ⇒ 立刻放行啟動（不必等 5 秒），政策維持內建值', async () => {
  const env = mkPolicyEnv({ allowedMarks: ['I', 'J'], lockedSets: [] });
  env.fa.firestore = () => ({ collection: () => ({ doc: () => ({ onSnapshot: (_n, onErr) => { env.meter.listens++; setImmediate(() => onErr(new Error('PERMISSION_DENIED'))); return () => {}; } }) }) });
  let fired = false;
  const m = await loadPolicyBlock(env, { startupTimeoutHook: () => { fired = true; } });
  assert.equal(m.live, null); assert.deepEqual(env.TENG.cur, env.TENG.DEFAULT_CARD_POLICY);
  assert.ok(fired, '5 秒計時器應該有掛上（但不必等它）');
});
await T('B8 ★保險：同一條監聽滿 6 小時 ⇒ 下一輪重建一次（政策不變、仍只有一條、一天約 4 次讀取）', async () => {
  const env = mkPolicyEnv({ allowedMarks: ['I', 'J'], lockedSets: [] });
  const m = await loadPolicyBlock(env);
  const r0 = env.meter.reads;
  for (let i = 0; i < 1440; i++) { env.clock.now += 60000; await env.timers[0].fn(); }
  await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r));
  assert.equal(env.meter.listens, 1 + 4, '一天應重建 4 次，實得 ' + (env.meter.listens - 1));
  assert.equal(env.liveListeners(), 1, '舊監聽沒退訂');
  assert.ok(env.meter.reads - r0 <= 4, '一天讀取 ' + (env.meter.reads - r0));
  assert.ok(m.live); assert.deepEqual(env.TENG.cur.allowedMarks, ['I', 'J']);
});
await T('B6 舊 bundle（沒有 setCardPolicy）⇒ 不建監聽、不讀', async () => {
  const env = mkPolicyEnv({ allowedMarks: ['I', 'J'], lockedSets: [] });
  delete env.TENG.setCardPolicy;
  const m = await loadPolicyBlock(env);
  await env.tick();
  assert.equal(m.live, null); assert.equal(env.meter.reads, 0);
});

// ═════════════════════════ ④ admin 頁：游標翻頁 ═════════════════════════
function mkAdminPage(server) {
  const block = between(HTML, '// >>> v195-feedback-paging', '// <<< v195-feedback-paging');
  const el = { innerHTML: '', scrollIntoView() {} };
  const calls = [];
  const document = { getElementById: (id) => (id === 'tab-feedback' ? el : null) };
  const window = {};
  const api = async (url) => { calls.push(url); return server(url); };
  const f = new Function('document', 'window', 'api', 'renderFeedbackItem', 'currentTab', 'escapeHtml',
    block + '\nreturn { loadFeedback, get page() { return feedbackPage; }, get list() { return feedbackList; } };');
  const m = f(document, window, api, (x) => '<i>' + x.id + '</i>', 'feedback', (s) => s);
  return { m, el, calls, window };
}
/** 用 A 段的真伺服器 handler 當後台 */
function realServer(fbs) {
  const x = loadFeedbackServer(fbs);
  return async (url) => {
    const u = new URL('http://x' + url);
    if (u.pathname === '/api/admin/firebase/users/lookup') return { emails: {} };
    const r = mkRes(); await x.listHandler({ query: Object.fromEntries(u.searchParams) }, r);
    return r.code === 200 ? r.body : { error: r.body.error };
  };
}
console.log('【C】admin 頁：意見回饋游標翻頁');
await T('C1 ★第一頁顯示伺服器的總數／未回覆數；下一頁、上一頁、第一頁都讀對的那一頁', async () => {
  const fbs = mkFeedbacks(); const truth = listedTruth(fbs);
  const p = mkAdminPage(realServer(fbs));
  await p.m.loadFeedback();
  assert.ok(p.el.innerHTML.includes('意見回饋（' + fbs.length + '，未回覆 ' + unrepliedTruth(fbs) + '）'), p.el.innerHTML.slice(0, 120));
  assert.deepEqual(p.m.list.map((f) => f.id), truth.slice(0, 10));
  await p.window.fbGoPage(2); await new Promise((r) => setImmediate(r));
  assert.deepEqual(p.m.list.map((f) => f.id), truth.slice(10, 20), '第二頁');
  await p.window.fbGoPage(3); await new Promise((r) => setImmediate(r));
  assert.deepEqual(p.m.list.map((f) => f.id), truth.slice(20, 30), '第三頁');
  await p.window.fbGoPage(2); await new Promise((r) => setImmediate(r));
  assert.deepEqual(p.m.list.map((f) => f.id), truth.slice(10, 20), '上一頁');
  await p.window.fbGoPage(1); await new Promise((r) => setImmediate(r));
  assert.deepEqual(p.m.list.map((f) => f.id), truth.slice(0, 10), '第一頁');
  assert.ok(p.calls.filter((c) => c.startsWith('/api/admin/firebase/feedback')).every((c) => /pageSize=10/.test(c)), '每次都要帶頁大小');
  assert.ok(!/最後一頁/.test(p.el.innerHTML), '游標分頁不可以有「最後一頁」');
});
await T('C2 ★回覆後重讀「同一頁」（loadFeedback(false)），未回覆數跟著更新', async () => {
  const fbs = mkFeedbacks(); const truth = listedTruth(fbs);
  const p = mkAdminPage(realServer(fbs));
  await p.m.loadFeedback();
  await p.window.fbGoPage(2); await new Promise((r) => setImmediate(r));
  const target = fbs.find((d) => d._id === truth[13]); target.reply = '已處理';
  await p.m.loadFeedback(false);
  assert.equal(p.m.page, 2); assert.deepEqual(p.m.list.map((f) => f.id), truth.slice(10, 20));
  assert.ok(p.el.innerHTML.includes('未回覆 ' + unrepliedTruth(fbs) + '）'), '未回覆數沒更新');
});
await T('C3 最後一頁只剩的那則被刪 ⇒ 自動退回上一頁，不顯示空白', async () => {
  const fbs = mkFeedbacks().slice(0, 11); const truth = listedTruth(fbs);
  const p = mkAdminPage(realServer(fbs));
  await p.m.loadFeedback(); await p.window.fbGoPage(2); await new Promise((r) => setImmediate(r));
  assert.deepEqual(p.m.list.map((f) => f.id), truth.slice(10));
  fbs.splice(fbs.findIndex((d) => d._id === truth[10]), 1);
  await p.m.loadFeedback(false);
  assert.equal(p.m.page, 1); assert.equal(p.m.list.length, 10);
});
await T('C4 舊伺服器（回應沒有 paged）⇒ 照舊在瀏覽器分頁', async () => {
  const all = listedTruth(mkFeedbacks()).map((id) => ({ id, content: id }));
  const p = mkAdminPage(async () => ({ feedback: all, at: NOW, truncated: false, cached: true }));
  await p.m.loadFeedback();
  assert.ok(p.el.innerHTML.includes('意見回饋（' + all.length + '，'));
  await p.window.fbGoPage(3);
  assert.ok(p.el.innerHTML.includes('<i>' + all[20].id + '</i>'), '舊伺服器的瀏覽器分頁壞了');
  assert.equal(p.calls.filter((c) => c.startsWith('/api/admin/firebase/feedback')).length, 1, '舊伺服器翻頁不該再打 API');
});
await T('C6 翻頁失敗（伺服器回錯）⇒ 回第一頁並顯示提示，不是靜默', async () => {
  const fbs = mkFeedbacks(); const srv = realServer(fbs);
  let failNext = false;
  const p = mkAdminPage(async (url) => (failNext && /afterId=/.test(url) ? { error: JSON.stringify({ error: '游標那一則已被刪除，請回第一頁' }) } : srv(url)));
  await p.m.loadFeedback();
  failNext = true;
  await p.window.fbGoPage(2); await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r));
  assert.equal(p.m.page, 1);
  assert.ok(/第 2 頁讀取失敗（游標那一則已被刪除，請回第一頁）/.test(p.el.innerHTML), '沒有提示或顯示了原始 JSON：' + p.el.innerHTML.slice(0, 200));
  await p.m.loadFeedback(false);
  assert.ok(!/讀取失敗/.test(p.el.innerHTML), '下一次讀取應清掉提示');
});
await T('C7 連點翻頁：較早送出、較晚回來的那一頁不可以蓋掉最後一次', async () => {
  const fbs = mkFeedbacks(); const truth = listedTruth(fbs); const srv = realServer(fbs);
  const gates = [];
  const p = mkAdminPage(async (url) => { if (/afterId=/.test(url)) await new Promise((r) => gates.push(r)); return srv(url); });
  await p.m.loadFeedback();
  await p.window.fbGoPage(2);           // 卡在 gate
  const pending2 = gates.length;
  p.window.fbGoPage(1);                 // 第一頁不帶游標，立刻回來
  await new Promise((r) => setTimeout(r, 5));
  gates.forEach((r) => r()); await new Promise((r) => setTimeout(r, 5));
  assert.ok(pending2 >= 1);
  assert.deepEqual(p.m.list.map((f) => f.id), truth.slice(0, 10), '晚到的第二頁蓋掉了第一頁');
});
await T('C5 admin 頁版本 ≥ v1.95，且標題與頁首一致（v6.712 起不釘死版本號，Rule 40）', () => {
  const t = /<title>PTCG Oracle Admin v1\.(\d+)<\/title>/.exec(HTML), h = /PTCG Oracle Admin <span class="small">v1\.(\d+)<\/span>/.exec(HTML);
  assert.ok(t && h, '找不到版本');
  assert.ok(Number(t[1]) >= 95 && t[1] === h[1], '標題 v1.' + (t && t[1]) + '、頁首 v1.' + (h && h[1]));
});

console.log(`\n${pass} PASS / ${fail} FAIL` + (fail ? '（紅：' + failed.join('、') + '）' : ''));
if (headFail) {
  // HEAD-FAIL：v6.709 沒有這些區塊，下列每一條都必須紅（審查 P3-6）
  const MUST = ['A1', 'A3', 'A8', 'A10', 'A14', 'B1', 'B3', 'B8', 'C1', 'C6', 'C7'];
  const green = MUST.filter((k) => !failed.includes(k));
  console.log('HEAD-FAIL 模式（v6.709）：' + (green.length ? '⚠ 應紅卻綠：' + green.join('、') : '應紅的 ' + MUST.length + ' 條全部紅'));
  process.exit(green.length ? 1 : 0);
}
process.exit(fail ? 1 : 0);
