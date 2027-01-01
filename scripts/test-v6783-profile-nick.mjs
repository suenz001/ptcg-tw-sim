// 以原始碼執行名片讀寫、跨分頁同步與排隊交接。只替換網路與瀏覽器邊界。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildSync, transformSync } from 'esbuild';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';

const root = process.cwd();
const base = '1c7c90f3';
const paths = ["src/lib/profile/profile-api.ts","src/lib/profile/PlayerProfileEditor.svelte","src/lib/profile/my-profile-cache.ts","src/routes/game/+page.svelte"];
const sources = get => paths.map(path => normEol(get(path)));
const current = sources(path => readFileSync(path, 'utf8'));
const js = text => transformSync(text, { loader: 'ts', format: 'cjs' }).code;
const fn = (text, name) => {
  const start = text.indexOf('  async function ' + name + '(');
  assert.ok(start >= 0, name);
  return text.slice(start, text.indexOf('\n  }', start) + 4);
};
const bundle = buildSync({
  entryPoints: ['src/lib/account/account-store.ts'], write: false, bundle: true,
  platform: 'node', format: 'cjs',
}).outputFiles[0].text;
function account(window, localStorage) {
  const mod = { exports: {} };
  new Function('exports', 'module', 'window', 'localStorage', bundle)(mod.exports, mod, window, localStorage);
  return mod.exports;
}
const ctx = { uid: 'a', token: '測試' };
const cache = (a, nick, uid = 'a') => a.writeAccountCache({ uid, nick, named: true, anon: false });
function profile(api, a, reqJson) {
  const mod = { exports: {} };
  const code = js(api.replace(/async function reqJson<T>[\s\S]*?\n}/, 'const reqJson = request;'));
  const imports = name => name === 'svelte/store' ? { get: store => {
    let value;
    store.subscribe(v => { value = v; })();
    return value;
  } } : name.endsWith('account-store') ? a : {};
  new Function('exports', 'module', 'require', 'request', code)(mod.exports, mod, imports, reqJson);
  return mod.exports;
}
async function runSave(editor, action) {
  const a = account();
  cache(a, '訪客1234');
  const save = new Function('a', 'action', 'ctx', 'cache', js(
    'let saving, saveMsg, saveOk, active=true, serverProfile, nick, bio, avatar, pinnedIds, showTotalWins, showPostEngagement, postEngagementTouched, showOfficialCrowns, showCommunityCrowns, rkReady=true, rkChosen, rkSaved, rkAdmin, rankedSetFrame;\n' +
    'const {accountCache,writeAccountCache}=a, get=s=>{let v;s.subscribe(x=>{v=x;})();return v;}, cacheMyProfile=(uid,p)=>cache(a,p.nick,uid), onsaved=p=>cache(a,p.nick), getAuthCtx=()=>ctx;\n' +
    'const saveMyProfile=()=>{if(action==="關閉名片"||action==="換帳號") active=false; if(action==="換帳號") cache(a,"另一人","b"); return {ok:true,data:{nick:"新名"}}};\n' +
    'const clampAvatarCrop=()=>null, clampAvatarFrame=x=>x, rankedSaveFrameChoice=()=>{if(action==="關閉外框") active=false; if(action==="再次改名")cache(a,"後改的名");return {sent:true,res:{ok:true,avatarFrame:"gold"}}};\n' +
    fn(editor, 'saveProfile') + '\nreturn saveProfile();'));
  await save(a, action, ctx, cache);
  return a;
}
const tests = {
  async '延遲舊回應'([api,,, game]) {
    const a = account();
    cache(a, '訪客1234');
    const p = profile(api, a, async () => ({ ok: true, data: { profile: { nick: '訪客1234' } } }));
    const read = p.fetchMyProfile(ctx);
    cache(a, '新名');
    const result = await read;
    const start = game.indexOf('      if (r.ok) {', game.indexOf('const r = await fetchMyProfile(ctx);'));
    const body = game.slice(start, game.indexOf('\n      }', start) + 8);
    const apply = new Function('r', 'syncMyProfileNick', 'let myRoomInviteKey;\n' + body + '\nreturn myRoomInviteKey;');
    result.data.roomInviteKey = '測試收件碼';
    assert.equal(apply(result, p => cache(a, p.nick)), '測試收件碼');
    assert.equal(a.playerNameOf('a'), '新名');
  },
  async '正常讀取與同名回應'([api]) {
    const a = account();
    const p = profile(api, a, async () => ({ ok: true, data: { profile: { nick: '新名' } } }));
    assert.equal((await p.fetchMyProfile(ctx)).data.nick, '新名');
    const read = p.fetchMyProfile(ctx);
    cache(a, '新名');
    const result = await read;
    assert.equal(result.data.nick, '新名');
    assert.ok(!result.stale);
  },
  async '跨分頁同步'([,,, game]) {
    let listener, raw;
    const storage = { getItem: () => raw, setItem: (_, value) => { raw = value; } };
    const a = account({ addEventListener: (event, fn) => { if (event === 'storage') listener = fn; } }, storage);
    const tab = account(undefined, storage);
    const start = game.indexOf('  $effect(() => { const u = firebaseUser?.uid; if (!u && !authInitializing)');
    assert.ok(start >= 0);
    const effects = game.slice(game.indexOf('\n', game.indexOf('  let myDeckId', game.indexOf('  function useGuestName('))), start);
    const sync = new Function('firebaseUser', 'isAnonymous', 'myName', '$accountCache',
      'const $effect = f => f(), untrack = f => f(), profileSelf = null;\n' + effects + '\nreturn myName;');
    cache(tab, '新名');
    listener({ key: 'ptcg_acct_v1' });
    let value;
    a.accountCache.subscribe(v => { value = v; })();
    assert.equal(sync(ctx, false, '訪客1234', value), '新名');
    assert.equal(sync({ uid: 'b' }, false, '原名', value), '原名');
    assert.equal(sync(ctx, true, '訪客', value), '訪客');
  },
  async '外框等待中關閉'([, editor]) {
    const a = await runSave(editor, '關閉外框');
    assert.equal(a.playerNameOf('a'), '新名');
  },
  async '儲存回應前關閉'([, editor]) {
    const a = await runSave(editor, '關閉名片');
    assert.equal(a.playerNameOf('a'), '新名');
    const b = await runSave(editor, '換帳號');
    assert.equal(b.playerNameOf('b'), '另一人');
  },
  async '外框回應晚於改名'([, editor]) {
    const a = await runSave(editor, '再次改名');
    assert.equal(a.playerNameOf('a'), '後改的名');
    let frame;
    a.accountCache.subscribe(c => { frame = c.frame; })();
    assert.equal(frame, 'gold');
  },
  async '補讀驗證期間改名'([,, source]) {
    const a = account();
    let calls = 0;
    const imports = name => name === 'svelte/store' ? { get: s => {
      let v;
      s.subscribe(x => { v = x; })();
      return v;
    } } : name.endsWith('account-store') ? a : name.endsWith('auth-ctx') ? {
      friendsCtxFromAuth: async () => { if (++calls === 2) cache(a, '新名'); return ctx; },
    } : { fetchMyProfile: async () => ({ ok: true, data: { nick: '訪客1234' } }) };
    const mod = { exports: {} };
    new Function('exports', 'module', 'require', js(source))(mod.exports, mod, imports);
    await mod.exports.ensureMyProfileCached('a');
    assert.equal(calls, 2);
    assert.equal(a.playerNameOf('a'), '新名');
  },
  async '排隊快照與大廳分離'([,,, game]) {
    const start = game.indexOf('  function cmTakeOver(');
    const take = game.slice(start, game.indexOf('\n  }', start) + 4);
    const run = new Function(js('let myName="新名", rkAutoOpened, cmEntering, cmDeckId, cmFirstPref, cmKind, cmFormKind, cmError, cmNotice, cmGen=0, cmFlow, cmFlowJoined, rkHandoffDeck, cmReqSeq=0;\n' +
      'const newMatchFlow=()=>({}), cmApply=()=>{};\n' + take + '\ncmTakeOver({name:"舊名"}); return [myName,rkHandoffDeck.name];'));
    assert.deepEqual(run(), ['新名', '舊名']);
  },
};
let failures = 0;
async function check(label, name, data, expectRed) {
  try {
    await tests[name](data);
    if (expectRed) { failures++; console.error('FAIL 未翻紅', label, name); }
    else console.log('PASS', label, name);
  } catch (e) {
    if (expectRed && e.code === 'ERR_ASSERTION') console.log('預期紅', label, name);
    else { failures++; console.error('FAIL', label, name, e.message); }
  }
}
for (const name of Object.keys(tests)) await check('現行', name, current, false);
if (process.argv.includes('--src-base')) {
  if (hasBaseCommit(root, base)) {
    const old = sources(path => readBaseBlob(root, base, path).out);
    for (const name of Object.keys(tests)) await check('上一版', name, old, name !== '正常讀取與同名回應');
  } else shallowSkip('v6783 HEAD-FAIL', '由現行行為與突變涵蓋');
}
for (const [name, index, from, to] of [
  ['延遲舊回應', 0, 'current.nick !== before', 'current.nick === before'],
  ['跨分頁同步', 3, 'c?.uid === firebaseUser.uid', 'c?.uid !== firebaseUser.uid'],
  ['外框等待中關閉', 1, 'onsaved?.(p);', ''],
  ['儲存回應前關閉', 1, 'cacheMyProfile(ctx.uid, res.data);', 'void 0;'],
  ['外框回應晚於改名', 1, 'writeAccountCache({ uid: ctx.uid, frame: serverProfile.avatarFrame });', 'onsaved?.(serverProfile);'],
  ['延遲舊回應', 3, 'if (!r.stale) syncMyProfileNick(r.data);', 'syncMyProfileNick(r.data);'],
  ['補讀驗證期間改名', 2, '=== uid && !has()', '=== uid'],
  ['排隊快照與大廳分離', 3, 'cmDeckId = h.deckId;', 'myName = h.name; cmDeckId = h.deckId;'],
]) {
  const changed = current.slice();
  assert.equal(changed[index].split(from).length, 2, from);
  changed[index] = changed[index].replace(from, to);
  await check('突變', name, changed, true);
}
if (failures) process.exitCode = 1;
console.log('=== SCRIPT-END v6783-profile-nick ===');
