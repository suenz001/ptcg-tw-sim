#!/usr/bin/env node
// ⭐ AI 練習場（scripts/sim/）守衛：小秘書驗收清單逐項自動化，確保工具本身沒壞、結果可信
//   1 隔離：程序內網路請求一律被擋（正對照：SIM_SELFTEST_FETCH 逐一真的發出 fetch／https／http／net／Socket／tls／dns，全部要被擋下）
//   2 重現：同參數跑兩次，逐場結果（勝方、回合數、動作序列雜湊）完全一致；--verify-repro（含倒序重跑、含 --opp-ai 基準版）也要通過
//   2f 打法表：N的索羅亞克會自動載入 n-zoroark-ex；有表／沒表（--no-playbook）同種子的動作序列要不同（證明表真的有被 AI 讀到）
//   3 指定牌組生效：log 裡 A 側（owner 0）出現的卡名都在 A 的牌表裡、B 側同理
//   4 指定先攻生效：alt 模式逐場先攻 A、B 交替，且 log 裡第一個「回合 1 主階段」的行動者就是那一方
//   5 彙總＝逐場加總
//   6 sim-compare 門檻：總退步 >2pp 擋下、單一對局退步 >8pp 不通過、沒分出變多擋下、樣本不足不給 🟢；
//     題目不同（種子、引擎指紋、對手 AI 沒釘版、牌表內容）拒絕比較、全部沒分出直接報錯
//   7 評估電池：沒釘對手 AI（--opp-ai）就拒跑
//   8 不改 repo：已追蹤的檔案沒被改、子程序的打包暫存檔沒有殘留
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
let pass = 0, fail = 0; const fails = [];
const chk = (name, cond, extra) => { if (cond) { pass++; console.log('  ✅ ' + name); } else { fail++; fails.push(name); console.log('  ❌ ' + name + (extra ? '  ' + String(extra).slice(0, 400) : '')); } };
const TMP = mkdtempSync(join(tmpdir(), 'simtest-'));
process.on('exit', () => { try { rmSync(TMP, { recursive: true, force: true }); } catch { /* noop */ } });
const pids = [];
const run = (script, args, env = {}) => {
  const r = spawnSync(process.execPath, [join(ROOT, 'scripts/sim', script), ...args], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, ...env }, maxBuffer: 64 << 20, timeout: 300000 });
  if (r.pid) pids.push(r.pid);
  return r;
};
// 只看已追蹤的檔案：全套是平行跑的，別的守衛也會在 repo 根寫自己的暫存檔（未追蹤），不能拿來判斷本支
const gitStatus = () => { try { return execFileSync('git', ['-C', ROOT, 'status', '--porcelain', '--untracked-files=no'], { encoding: 'utf8' }); } catch { return null; } };
const before = gitStatus();

console.log('1 隔離');
{
  const r = run('sim-batch.mjs', [], { SIM_SELFTEST_FETCH: '1' });
  chk('1 七種網路請求逐一真的發出，全部被擋下', r.status === 0 && /全部已擋下/.test(r.stdout) && (r.stdout.match(/已擋下/g) || []).length === 8, r.stdout + r.stderr);
}

console.log('2～5 批次');
const A = '胡地', B = '呆呆王';
const o1 = join(TMP, 'r1'), o2 = join(TMP, 'r2');
const base = ['--a', A, '--b', B, '--games', '6', '--seed', '7', '--log', 'actions'];
const r1 = run('sim-batch.mjs', [...base, '--out', o1]), r2 = run('sim-batch.mjs', [...base, '--out', o2]);
chk('2a 兩次都成功結束', r1.status === 0 && r2.status === 0, r1.stderr + r2.stderr);
let s1 = null, s2 = null;
try { s1 = JSON.parse(readFileSync(join(o1, 'summary.json'), 'utf8')); s2 = JSON.parse(readFileSync(join(o2, 'summary.json'), 'utf8')); } catch (e) { chk('2b 讀得到結果檔', false, e.message); }
if (s1 && s2) {
  const key = (s) => JSON.stringify(s.games.map((g) => [g.seed, g.first, g.winner, g.turns, g.steps, g.actionsHash]));
  chk('2b 同參數兩次逐場完全一致（勝方、回合、步數、動作序列雜湊）', key(s1) === key(s2) && s1.games.length === 6);
  chk('2c 真的有在對打（每場都有動作、雜湊彼此不同）', s1.games.every((g) => g.steps > 10) && new Set(s1.games.map((g) => g.actionsHash)).size === 6);
  const vr = run('sim-batch.mjs', ['--a', A, '--b', B, '--games', '4', '--verify-repro']);
  chk('2d --verify-repro 通過（第二次倒著跑也一致 ⇒ 沒有跨局殘留）', vr.status === 0 && /重現性通過/.test(vr.stdout), vr.stdout + vr.stderr);
  const vo = run('sim-batch.mjs', ['--a', A, '--b', B, '--games', '4', '--opp-ai', 'HEAD', '--verify-repro']);
  chk('2e 對手 AI 釘版（--opp-ai HEAD，走基準版打包）也可重現', vo.status === 0 && /重現性通過/.test(vo.stdout), vo.stdout + vo.stderr);
  const pbOn = run('sim-batch.mjs', ['--a', 'N的索羅亞克', '--b', A, '--games', '6', '--out', join(TMP, 'pb1')]);
  const pbOff = run('sim-batch.mjs', ['--a', 'N的索羅亞克', '--b', A, '--games', '6', '--no-playbook', '--out', join(TMP, 'pb0')]);
  let pbDiff = -1, pbMeta = null;
  try {
    const x = JSON.parse(readFileSync(join(TMP, 'pb1', 'summary.json'), 'utf8')), y = JSON.parse(readFileSync(join(TMP, 'pb0', 'summary.json'), 'utf8'));
    pbMeta = [x.meta.playbooks, y.meta.playbooks];
    pbDiff = x.games.filter((g, i) => g.actionsHash !== y.games[i].actionsHash).length;
  } catch { /* 下面會紅 */ }
  chk('2f 打法表：N的索羅亞克自動載入 n-zoroark-ex，--no-playbook 不載入；同種子有表／沒表的動作序列不同', pbOn.status === 0 && pbOff.status === 0
    && pbMeta?.[0]?.A === 'n-zoroark-ex' && pbMeta?.[1]?.A == null && pbDiff > 0, JSON.stringify({ pbMeta, pbDiff }));

  // 3 牌組
  const g1 = JSON.parse(readFileSync(join(o1, 'games', 'game-0001.json'), 'utf8'));
  chk('3a log 的 meta 記錄了指定的牌組', g1.meta.decks.A.name === A && g1.meta.decks.B.name === B);
  const cardsByOwner = [new Set(), new Set()];
  for (const st of g1.steps) for (const v of Object.values(st.action)) if (v && typeof v === 'object' && 'owner' in v && 'name' in v) cardsByOwner[v.owner].add(v.name);
  // 兩副牌各有自己的基礎寶可夢：胡地牌組的「凱西」、呆呆王牌組的「呆呆獸」——各自只出現在自己那一側 ⇒ 座位沒放反
  chk('3b A 側出現的卡屬於 A 牌組、B 側屬於 B 牌組（招牌卡不跑到對面）',
    cardsByOwner[0].has('凱西') && cardsByOwner[1].has('呆呆獸') && !cardsByOwner[1].has('凱西') && !cardsByOwner[0].has('呆呆獸'),
    JSON.stringify({ a: [...cardsByOwner[0]], b: [...cardsByOwner[1]] }));

  // 4 先攻
  chk('4a alt 模式逐場 A、B 交替先攻，同一個種子打兩場', s1.games.map((g) => g.first).join('') === 'ABABAB' && s1.games[0].seed === s1.games[1].seed && s1.games[1].seed + 1 === s1.games[2].seed);
  const firstMainActor = (g) => g.steps.find((st) => st.turn === 1 && !/PLACE_ACTIVE|BENCH_POKEMON|FINISH_SETUP|MULLIGAN|RESOLVE_SELECTION/.test(st.action.type))?.actor;
  const g2 = JSON.parse(readFileSync(join(o1, 'games', 'game-0002.json'), 'utf8'));
  chk('4b log 裡第 1 回合的第一個主階段動作由指定的先攻方做出（第 1 場 A、第 2 場 B）', firstMainActor(g1) === 'A' && firstMainActor(g2) === 'B',
    JSON.stringify([firstMainActor(g1), firstMainActor(g2)]));
  const ra = run('sim-batch.mjs', ['--a', A, '--b', B, '--games', '2', '--first', 'b', '--out', join(TMP, 'fb')]);
  const sb = ra.status === 0 ? JSON.parse(readFileSync(join(TMP, 'fb', 'summary.json'), 'utf8')) : null;
  chk('4c --first b ⇒ 全部 B 先攻', sb && sb.games.every((g) => g.first === 'B'));

  // 5 彙總
  const wA = s1.games.filter((g) => g.winner === 'A').length, dec = s1.games.filter((g) => g.winner).length;
  chk('5 彙總＝逐場加總（全部、A 先攻、B 先攻）', s1.total.winsA === wA && s1.total.decided === dec
    && s1.aFirst.games + s1.bFirst.games === 6 && s1.aFirst.winsA + s1.bFirst.winsA === wA && s1.anomalies.count === 6 - dec);
  chk('5b 結果檔標示版本（commit、AI 指紋、Node 版本、網路已封鎖）', /^[0-9a-f]{40}$/.test(s1.meta.commit ?? '') && /^[0-9a-f]{16}$/.test(s1.meta.aiSigA) && s1.meta.networkBlocked === true);

  // 6 比較門檻（用假資料直接驗判定邏輯）
  const mk = (dir, name, wins, sig, { n = 100, undecided = 0, meta = {} } = {}) => {
    mkdirSync(join(dir, name), { recursive: true });
    const games = Array.from({ length: n }, (_, i) => ({ game: i + 1, seed: 1 + Math.floor(i / 2), first: i % 2 ? 'B' : 'A',
      winner: i >= n - undecided ? null : (i < wins ? 'A' : 'B'), outcome: i >= n - undecided ? 'stuck_loop' : 'ended', turns: 8 }));
    writeFileSync(join(dir, name, 'summary.json'), JSON.stringify({ meta: { ...s1.meta, games: n, oppAi: 'pinned', oppAiSha: 'a'.repeat(40), aiSigA: sig, ...meta }, games }));
  };
  const cb = join(TMP, 'cb'), ca = join(TMP, 'ca');
  mk(cb, 'x', 50, 'old'); mk(cb, 'y', 50, 'old'); mk(ca, 'x', 51, 'new'); mk(ca, 'y', 40, 'new');   // y 退步 10pp、總計 −4.5pp
  const c1 = run('sim-compare.mjs', ['--before', cb, '--after', ca]);
  chk('6a 單一對局退步 >8pp ⇒ 不通過、總退步 >2pp ⇒ 擋下（exit 1）', c1.status === 1 && /不通過：y/.test(c1.stdout) && /擋下/.test(c1.stdout), c1.stdout);
  const cb2 = join(TMP, 'cb2'), ca2 = join(TMP, 'ca2');
  mk(cb2, 'x', 50, 'old'); mk(ca2, 'x', 54, 'new');
  const c2 = run('sim-compare.mjs', ['--before', cb2, '--after', ca2]);
  chk('6b 總勝率 +4pp 但只有 100 場 ⇒ 不給 🟢、標樣本不足（exit 0）', c2.status === 0 && !/🟢/.test(c2.stdout) && /樣本不足/.test(c2.stdout), c2.stdout);
  const cb5 = join(TMP, 'cb5'), ca5 = join(TMP, 'ca5');
  mk(cb5, 'x', 250, 'old', { n: 500 }); mk(ca5, 'x', 270, 'new', { n: 500 });
  const c5 = run('sim-compare.mjs', ['--before', cb5, '--after', ca5]);
  chk('6b2 500 場、總勝率 +4pp、無崩盤 ⇒ 可以宣稱變強', c5.status === 0 && /🟢 可以宣稱變強/.test(c5.stdout), c5.stdout);
  const cb6 = join(TMP, 'cb6'), ca6 = join(TMP, 'ca6');
  mk(cb6, 'x', 50, 'old'); mk(ca6, 'x', 50, 'new', { undecided: 10 });   // 改後 10 場變成卡住：剔除後勝率反而上升
  const c6 = run('sim-compare.mjs', ['--before', cb6, '--after', ca6]);
  chk('6d 改後沒分出勝負的場次變多 ⇒ 擋下並列出種子（即使勝率看起來上升）', c6.status === 1 && /沒分出勝負的場次變多（0 → 10）/.test(c6.stdout) && /改後變成沒分出：種子/.test(c6.stdout), c6.stdout);
  const deckEdited = { ...s1.meta.decks, A: { ...s1.meta.decks.A, entriesHash: 'edited' } };
  for (const [tag, label, meta, re, both] of [
    ['e', '引擎或卡表指紋不同（中間 git pull 過）', { engineSig: 'zzzz' }, /引擎或卡表不同/, false],
    ['f', '對手 AI 沒釘版（same）', { oppAi: 'same（同 A：工作樹）', oppAiSha: 'same' }, /對手 AI 沒有釘版/, true],
    ['g', '牌表內容被改過（同一個檔名）', { decks: deckEdited }, /牌組內容被改過/, false],
  ]) {
    const bx = join(TMP, 'cb' + tag), ax = join(TMP, 'ca' + tag);
    mk(bx, 'x', 50, 'old', both ? { meta } : {}); mk(ax, 'x', 50, 'new', { meta });
    const c = run('sim-compare.mjs', ['--before', bx, '--after', ax]);
    chk(`6${tag} ${label} ⇒ 拒絕比較`, c.status === 1 && re.test(c.stderr), c.stderr);
  }
  const cbh = join(TMP, 'cbh'), cah = join(TMP, 'cah');
  mk(cbh, 'x', 250, 'old', { n: 500, undecided: 1 }); mk(cah, 'x', 270, 'new', { n: 500, undecided: 1 });
  const ch = run('sim-compare.mjs', ['--before', cbh, '--after', cah]);
  chk('6h 跑了 500 場、各有 1 場沒分出（沒變多）⇒ 仍可宣稱變強（樣本數看場數，不看剔除後的配對數）', ch.status === 0 && /🟢 可以宣稱變強/.test(ch.stdout), ch.stdout);
  const cbz = join(TMP, 'cbz'), caz = join(TMP, 'caz');
  mk(cbz, 'x', 0, 'old', { undecided: 100 }); mk(caz, 'x', 0, 'new', { undecided: 100 });
  const cz = run('sim-compare.mjs', ['--before', cbz, '--after', caz]);
  chk('6i 兩邊全部沒分出勝負 ⇒ 不可以靜默給 🟡，直接報錯', cz.status === 1 && /無法比較/.test(cz.stderr), cz.stdout + cz.stderr);
  const s3 = JSON.parse(readFileSync(join(ca2, 'x', 'summary.json'), 'utf8')); s3.meta.seed = 999; writeFileSync(join(ca2, 'x', 'summary.json'), JSON.stringify(s3));
  const c3 = run('sim-compare.mjs', ['--before', cb2, '--after', ca2]);
  chk('6c 種子不同（不是同一組題目）⇒ 拒絕比較', c3.status === 1 && /不是同一組題目/.test(c3.stderr), c3.stderr);
}

console.log('7a 自己組牌');
{
  // 用內建胡地預組的牌表，寫成「卡名＋#id」與「系列＋編號」混合的檔案；--check-deck 要判合法並印出可貼 admin 的標準格式
  const ok = run('sim-batch.mjs', ['--a', A, '--b', B, '--games', '2', '--log', 'actions', '--log-games', '1', '--out', join(TMP, 'dk')]);
  const f = join(TMP, 'deck.txt');
  const bad = join(TMP, 'bad.txt');
  writeFileSync(bad, '4 凱西 #14056\n');
  const b = run('sim-batch.mjs', ['--check-deck', bad]);
  chk('7a1 不合法的牌表（只有 4 張）⇒ 拒絕並說明原因', b.status === 1 && /不合法：.*60 張/.test(b.stdout), b.stdout + b.stderr);
  const lp = run('sim-batch.mjs', ['--list-presets']);
  chk('7a2 --list-presets 列得出預組', lp.status === 0 && /胡地\t__preset_alakazam__/.test(lp.stdout), lp.stdout.slice(0, 300));
  // 從預組原始碼抽胡地的牌表（站上唯一真實來源），組成牌表檔
  const src = readFileSync(join(ROOT, 'src/lib/decks/presets.ts'), 'utf8');
  const blk = src.slice(src.indexOf("id: '__preset_alakazam__'"), src.indexOf("id: '__preset_marnie_scrafty__'"));
  const ents = [...blk.matchAll(/cardId:\s*'([^']+)',\s*count:\s*(\d+)/g)].map((m) => `${m[2]} x #${m[1]}`);
  const pool = new Map();
  for (const fn of readdirSync(join(ROOT, 'static/cards'))) { if (!fn.endsWith('.json') || fn === 'index.json') continue; for (const c of JSON.parse(readFileSync(join(ROOT, 'static/cards', fn), 'utf8'))) pool.set(String(c.id), c); }
  writeFileSync(f, ents.map((l) => { const [n, , id] = l.split(' '); return `${n} ${pool.get(id.slice(1))?.name} ${id}`; }).join('\n'));
  const c = run('sim-batch.mjs', ['--check-deck', f, '--name', '測試胡地']);
  const pasted = c.stdout.split('\n').filter((l) => /^\d+ .+ #\S+$/.test(l));
  chk('7a3 合法牌表 ⇒ 判合法、60 張、印出「張數 卡名 #id」標準格式（行數＝牌表種類數）', ok.status === 0 && c.status === 0 && /合法：「測試胡地」共 60 張/.test(c.stdout)
    && ents.length > 5 && pasted.length === ents.length, c.stdout.slice(0, 400) + c.stderr);
  // 標準格式再餵回去要一樣合法（貼到 admin 的就是這段）
  writeFileSync(join(TMP, 'round.txt'), pasted.join('\n'));
  const c2 = run('sim-batch.mjs', ['--check-deck', join(TMP, 'round.txt'), '--name', '測試胡地']);
  chk('7a4 印出的標準格式再檢查一次仍合法（貼到 admin 的就是這段）', c2.status === 0 && /共 60 張/.test(c2.stdout), c2.stdout + c2.stderr);
}

console.log('7 評估電池');
{
  const r = run('sim-battery.mjs', ['--deck', A, '--out', join(TMP, 'bat')]);
  chk('7 沒給 --opp-ai ⇒ 拒跑（對手 AI 一定要釘版）', r.status === 1 && /--opp-ai 必填/.test(r.stderr), r.stderr);
}

console.log('9 上架工具 upload-preset（連本機假伺服器，不碰正式站）');
{
  const { createServer } = await import('node:http');
  const { spawn } = await import('node:child_process');
  const reqs = [];
  const srv = createServer((req, res) => {
    let body = ''; req.on('data', (d) => { body += d; });
    req.on('end', () => {
      reqs.push({ method: req.method, url: req.url, auth: req.headers.authorization ?? null, body: body ? JSON.parse(body) : null });
      res.setHeader('Content-Type', 'application/json');
      if (req.url.startsWith('/auth')) {
        if (reqs.at(-1).body?.password === 'wrong') { res.statusCode = 400; return res.end(JSON.stringify({ error: { message: 'INVALID_LOGIN_CREDENTIALS' } })); }
        return res.end(JSON.stringify({ idToken: 'TOKEN123' }));
      }
      if (req.method === 'GET') return res.end(JSON.stringify({ revision: 7, decks: [] }));
      const b = reqs.at(-1).body;
      if (b.action === 'preview') return res.end(JSON.stringify({ deck: {}, cards: [{ name: '凱西', setCode: 'M1S', collectorNumber: '036/063', count: 60 }] }));
      return res.end(JSON.stringify({ ok: true, revision: 8 }));
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const deckF = join(TMP, 'up.txt'); writeFileSync(deckF, '60 凱西 #14056\n');
  const up = (extra, env) => new Promise((res) => {
    const p = spawn(process.execPath, [join(ROOT, 'scripts/sim/upload-preset.mjs'), '--deck', deckF, '--name', '測試', '--api', `http://127.0.0.1:${port}`, '--auth-url', `http://127.0.0.1:${port}/auth`, ...extra],
      { cwd: ROOT, env: (() => { const e = { ...process.env, SIM_UPLOAD_TEST: '1', ...env }; if (!env.PTCG_PASSWORD) delete e.PTCG_PASSWORD; return e; })() });
    let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
    p.on('close', (code) => res({ code, out }));
  });
  const SECRET = 'pw-should-not-print-9f3';
  let r = await up([], {});
  chk('9a 沒給 PTCG_PASSWORD ⇒ 拒跑、零請求', r.code === 1 && /PTCG_PASSWORD/.test(r.out) && reqs.length === 0, r.out);
  r = await up([], { PTCG_PASSWORD: SECRET });
  const dryOut = r.out;
  const dry = reqs.splice(0);
  chk('9b 沒加 --yes ⇒ 只登入＋預覽，沒有新增', r.code === 0 && dry.length === 2 && dry[0].url === '/auth' && dry[0].body.password === SECRET
    && dry[1].body.action === 'preview' && dry[1].auth === 'Bearer TOKEN123' && /只是預覽/.test(r.out), JSON.stringify(dry) + r.out);
  r = await up(['--yes'], { PTCG_PASSWORD: SECRET });
  const real = reqs.splice(0);
  const add = real.find((q) => q.body?.action === 'add')?.body;
  chk('9c 加 --yes ⇒ 預覽→讀目錄→新增，帶目錄版本與合格的操作識別碼', r.code === 0 && real.map((q) => q.body?.action ?? q.method).join(',') === 'POST,preview,GET,add'
    && add?.revision === 7 && /^[a-zA-Z0-9_-]{8,80}$/.test(add?.requestId ?? '') && add?.name === '測試' && /已上架/.test(r.out), JSON.stringify({ code: r.code, seq: real.map((q) => q.body?.action ?? q.method).join(',') }));
  const outs = [r.out];
  chk('9d（--yes 那次）密碼與登入憑證都不會出現在輸出', !r.out.includes(SECRET) && !r.out.includes('TOKEN123'));
  r = await up([], { PTCG_PASSWORD: 'wrong' }); outs.push(r.out); reqs.splice(0);
  chk('9e 密碼錯 ⇒ 登入失敗、不送任何網站請求、輸出不含密碼', r.code === 1 && /登入失敗/.test(r.out) && !r.out.includes('wrong'), r.out);
  for (const [flag, url] of [['--api', 'https://evil.example.com'], ['--auth-url', 'https://evil.example.com/steal']]) {
    const p = spawnSync(process.execPath, [join(ROOT, 'scripts/sim/upload-preset.mjs'), '--deck', deckF, '--name', '測試', flag, url], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, PTCG_PASSWORD: SECRET }, timeout: 60000 });
    chk(`9f ${flag} 改到別的網址 ⇒ 送出任何請求前就拒絕（防止把密碼／憑證送走）`, p.status === 1 && /只能是/.test(p.stderr) && !(p.stdout + p.stderr).includes(SECRET), p.stdout + p.stderr);
  }
  const noFlag = spawnSync(process.execPath, [join(ROOT, 'scripts/sim/upload-preset.mjs'), '--deck', deckF, '--name', '測試', '--api', `http://127.0.0.1:${port}`], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, PTCG_PASSWORD: SECRET, SIM_UPLOAD_TEST: '' }, timeout: 60000 });
  chk('9f3 平常（沒有測試旗標）連本機也不行', noFlag.status === 1 && /只能是/.test(noFlag.stderr), noFlag.stderr);
  const notTxt = join(TMP, 'secret.json'); writeFileSync(notTxt, '{}');
  const q = spawnSync(process.execPath, [join(ROOT, 'scripts/sim/upload-preset.mjs'), '--deck', notTxt, '--name', '測試'], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, PTCG_PASSWORD: SECRET }, timeout: 60000 });
  chk('9g 牌表檔不是 .txt ⇒ 拒絕（避免把別的檔案當牌表送出去）', q.status === 1 && /\.txt/.test(q.stderr), q.stderr);
  chk('9h 預覽那次的輸出也不含密碼與登入憑證', [dryOut, ...outs].every((o) => !o.includes(SECRET) && !o.includes('TOKEN123')));
  srv.close();
}

console.log('8 不改 repo');
chk('8a 跑完之後已追蹤的檔案沒有被改', before === null || gitStatus() === before, gitStatus());
const left = readdirSync(ROOT).filter((f) => pids.some((p) => f.startsWith(`.x-aish-${p}-`)));
chk(`8b 子程序（${pids.length} 個）的打包暫存檔都已清掉`, pids.length >= 10 && left.length === 0, left.join(','));

console.log(`\n${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAIL:\n  ' + fails.join('\n  ')); process.exit(1); }
