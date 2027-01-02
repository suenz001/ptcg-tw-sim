# PTCG-tw-sim Iron Rules（鐵律）

> 最後更新：v5.103（2026-05-25）— Rule 1 audit regex 強化（v5.098~v5.102 連續 4 次同類事故）
> 同步自：`/sessions/.../mnt/outputs/ptcg-push/SKILL.md`

這份文件記錄 ptcg-tw-sim 專案中經過慘痛教訓得到的鐵律。每條都對應一個或多個過去
push 失敗的 incident。違反任何一條都會讓推上去的版本崩潰、頁面 500、或 silently
吃掉程式碼。

如果你是新進的 AI agent，**修任何 effects.ts / engine.ts / +page.svelte 之前，
先讀完這份文件**。如果你只是要修小卡片邏輯，至少看 Rule 11 + Rule 12。

---

## CRITICAL iron rules — these have ALL been violated in past pushes

### Rule 1: Svelte template special characters MUST be HTML-entity escaped

Inside any `<script>`-less area of `src/routes/**/*.svelte` (the rendered template), these characters trigger Svelte parser errors:

- `{` and `}` — Svelte interprets `{...}` as a JavaScript expression. Writing `{seatIdx}` in changelog text crashes the build with `Expected token }`.
- `<` and `>` — `<` followed by space-then-letter (or any non-`!`/`/`/letter) might still be parsed as a tag start in strict modes. Even `若 incoming < local 即拒收` has caused a build failure.

**Always write these in changelog/help text:**

| Want to display | Write |
|---|---|
| `{` | `&#123;` |
| `}` | `&#125;` |
| `<` | `&lt;` |
| `>` | `&gt;` |

Or use full-width CJK forms: `｛｝＜＞`. Either works.

This rule has been violated in v2.461, v2.733, v2.82, **v5.043 / v5.045 / v5.087 / v5.098 / v5.100 / v5.101** (every push that touches changelog needs a follow-up patch). When writing a changelog with code-like fragments — generics, type signatures, comparison operators, object literals — assume the parser will choke and escape proactively.

**v5.098~v5.102 4 次連續事故 — 教訓**：

v5.098 changelog 我寫了 `<code>top:{(i+1) * _stepOB}px</code>` —
- esbuild build pass、tsc pass、Iron Rules Audit pass、Deploy pass ✓
- 但 runtime evaluate `{(i+1) * _stepOB}` 當 expression，`i` / `_stepOB` 在 +page.svelte scope 不存在 → ReferenceError 白畫面

v5.100 hotfix 用 regex auto-escape，**保留 backtick `` ` ` `` 內 `{}`** — 結果 Svelte 不認 backtick 為 escape，build fail。

v5.101 拿掉 backtick protection 全 escape — 但 regex 觸碰到別處結構，build fail。

v5.102 直接 `git cat-file -p` 拿 v5.095 commit byte-identical 覆蓋整個 +page.svelte → 才救活。

**根本原因**：舊 Rule 1 audit regex `\{\s*([a-zA-Z]\w*)\s*\}` 只抓 simple identifier `{foo}`，沒抓 expression `{(i+1) * step}` / `{obj.prop}` / `{fn(x)}` 等。**任何 `<code>...</code>` 內含 raw `{` 都該 flag**，不論內部是 identifier 還是 expression。

**REVISED audit regex（v5.103 加強）**：

```python
import re
with open('src/routes/+page.svelte', encoding='utf-8') as f:
    content = f.read()

# 抓 changelog-list 區段
match = re.search(r'<div class="changelog-list">(.*?)</div>\s*</details>\s*</section>',
                  content, flags=re.DOTALL)
if not match:
    raise SystemExit('changelog-list section not found — abort')
section = match.group(1)

# 保留合法 svelte syntax + 既有 HTML entity，剩餘 raw {} 全 flag
PROTECTED = [
    r'\{#(?:if|each|key|await)\s[^}]*\}',  # {#if} {#each} {#key} {#await}
    r'\{/(?:if|each|key|await)\}',          # {/if} {/each} ...
    r'\{:else(?:\s[^}]*)?\}',               # {:else} {:else if ...}
    r'\{:catch[^}]*\}',                     # {:catch}
    r'\{:then[^}]*\}',                      # {:then}
    r'\{@const\s[^}]*\}',                   # {@const ...}
    r'\{@html\s[^}]*\}',                    # {@html ...}
    r'&#123;|&#125;',                       # 既有 entity
]
cleaned = section
for pat in PROTECTED:
    cleaned = re.sub(pat, '', cleaned)
# 剩餘 raw { } 全是 Rule 1 違規
raw_open = cleaned.count('{')
raw_close = cleaned.count('}')
if raw_open or raw_close:
    print(f'❌ Rule 1 violation: raw {{ = {raw_open}, }} = {raw_close}')
    # show context (first 200 chars of cleaned that has {)
    idx = cleaned.find('{') if '{' in cleaned else cleaned.find('}')
    print(f'context: ...{cleaned[max(0,idx-80):idx+120]}...')
    raise SystemExit('Rule 1 violation — escape all raw { } before push')
print(f'✓ Rule 1 audit pass — no raw {{ or }} in changelog section')
```

**強制 pre-push 跑此 audit**（與 tsc 同等優先級）。**注意：禁用 backtick `` ` ` `` 包覆 raw `{}`** — Svelte template parser 不認 backtick 為 escape，必須直接用 `&#123;` / `&#125;` HTML entity。

**lazy chunk fetch audit**（已 push 後額外保險）：

```bash
# 找 routes chunk 跟首頁 lazy node（含 changelog 渲染）
NODES=$(curl -sS "https://www.ptcgtw-sim.com/" | grep -oE 'nodes/[0-9]+\.[A-Za-z0-9_-]+\.js')
for n in $NODES; do
  # fetch 線上 chunk，grep 危險 pattern：raw ${identifier} 或 raw {identifier} 在 minified output
  COUNT=$(curl -sS "https://www.ptcgtw-sim.com/_app/immutable/$n" 2>/dev/null | grep -cE '\$\{[a-z_]')
  [ "$COUNT" -gt 0 ] && echo "⚠️ $n: $COUNT suspicious \${identifier}"
done
```

**v5.045 教訓 — audit 範圍必須擴大**：

之前 Rule 1 audit 只抓 `<code>` 開頭含 `{` 的 pattern（regex `<code>\{`），漏掉「`<code>` 內部中間含 `{ identifier }`」的情況。v5.043 changelog 寫了 `<code>import { getBenchLimit } from '../../engine'</code>`，Svelte template parser 把 `<code>` 內 `{ getBenchLimit }` 當 simple expression evaluate → runtime ReferenceError → 整個首頁空白。tsc / esbuild / GitHub Actions Iron Rules Audit / Deploy 全部 success — 但 runtime 炸。

**強化 audit regex（pre-push 必跑）**：

```python
# 抓 <code>...</code> 內部含 simple identifier 包在 { } 的 pattern
import re
with open('src/routes/+page.svelte', encoding='utf-8') as f:
    content = f.read()
violations = []
for m in re.finditer(r'<code>([^<]*?)</code>', content):
    inner = m.group(1)
    if '`' in inner: continue  # template literal 內合法
    for cm in re.finditer(r'\{\s*([a-zA-Z]\w*)\s*\}', inner):
        line_no = content[:m.start() + cm.start()].count('\n') + 1
        violations.append((line_no, cm.group(1), inner[:80]))
if violations:
    for v in violations: print(f'L{v[0]} {{ {v[1]} }} in: {v[2]}')
    raise SystemExit('Rule 1 violation')
```

**驗證層次（v5.045 學到）**：
1. **esbuild build success** ≠ runtime success — esbuild 只做 syntax check
2. **tsc no errors** ≠ runtime success — tsc 不檢查 .svelte template expression scope
3. **GitHub Actions Iron Rules Audit success** ≠ runtime success — 只跑 grep
4. **GitHub Actions Deploy success** ≠ runtime success — build 通過但 hydrate 仍可能炸
5. **真正驗證**：fetch GitHub Pages 真實 bundle（含 lazy node chunks）grep 危險 pattern `\$\{identifier`

**lazy chunks audit**（push 完必做）：

```bash
# 找 app entry，挖出 nodes/N.HASH.js（route 編譯 chunk）
APP=$(curl -sS "https://suenz001.github.io/ptcg-tw-sim/" | grep -oE "_app/immutable/entry/app\.[a-zA-Z0-9_-]+\.js" | head -1)
NODES=$(curl -sS "https://suenz001.github.io/ptcg-tw-sim/$APP" | grep -oE 'nodes/[0-9]+\.[a-zA-Z0-9_-]+\.js')
for n in $NODES; do
  COUNT=$(curl -sS "https://suenz001.github.io/ptcg-tw-sim/_app/immutable/$n" | grep -c '\${[a-zA-Z]')
  echo "$n: $COUNT dangerous \${identifier} patterns"
done
```

任何 `$\{identifier}` 出現 = 潛在 ReferenceError（除非 identifier 真實存在 scope 內）。

### Rule 2: Don't run `git status`, `git add`, or `git commit` directly

The mounted `.git/index` returns `fatal: unknown index entry format` for these. Always use the **Python plumbing pipeline below**, which writes a fresh temp index file via `GIT_INDEX_FILE` and bypasses the broken index.

`git cat-file`, `git hash-object`, `git read-tree`, `git update-index`, `git write-tree`, `git commit-tree`, `git push` — these all work. The pipeline composes them.

### Rule 3: For large files, edit via HEAD blob in memory — don't read from disk after editing

`src/lib/game/effects.ts`, `src/routes/+page.svelte`, and `src/routes/game/+page.svelte` are 100KB+. Reading them from the mounted disk has historically truncated mid-multibyte-UTF-8 character (the mount layer caps at some byte count and slices through a 3-byte char), producing files that crash svelte-check / vite build with garbled syntax errors.

Always:
1. Read content with `git cat-file -p HEAD:<path>` (full blob, no truncation)
2. Apply edits in Python memory
3. Hash the new bytes with `git hash-object -w --stdin` (in-memory)
4. Write to disk with `os.O_WRONLY | os.O_TRUNC | os.O_CREAT` + `os.fsync` (so subsequent reads get full file)
5. **Never re-read the file from disk** to compute the blob hash — use the in-memory bytes you just wrote

### Rule 4: ALWAYS verify before pushing

Run one of:

```bash
npx tsc --noEmit -p . 2>&1 | grep -E "<file you touched>" | head -10
```

or for Svelte-specific issues:

```bash
timeout 35 npx svelte-check --threshold error --output human 2>&1 | grep -A 2 "<file you touched>" | head -10
```

The build (`npm run build` = `vite build`) catches Svelte template errors that `tsc --noEmit` misses. If you're touching a `.svelte` file and tsc passes, also try a quick Svelte-side check by glancing at what you wrote — particularly any changelog `<li>` blocks for special chars.

If you skipped this and the GitHub Actions build fails, the symptom is a red X on the workflow run. **Do not guess**. Open the run, expand the failed step, find the actual error line. The error always points to a specific file:line:col with a useful message.

### Rule 5: After a failed push, fix it in a NEW commit (don't force-push)

When the user says "push 失敗", that means GitHub Actions failed. The commit IS on `main` already; only the deploy job failed. To fix, edit + commit + push a new commit that overrides the broken state.

Use the next patch version (v2.73 → v2.731, v2.731 → v2.732, etc.). Don't try to amend or force-push — the user has been seeing the broken version of the version badge propagate via GitHub Pages cache.

### Rule 6: ABILITY_EFFECTS key 必須是 `'卡名|abilityIndex'`，永遠用 `regA(name, idx, fn)` helper

引擎查表用 `${cardName}|${action.abilityIndex}` 而 abilityIndex 是**數字**，不是特性名。

- `ABILITY_EFFECTS.set('卡名|特性名', fn)` 是 **silent fail**：按鈕不出現、效果不觸發、無錯誤 log
- 正確寫法：`regA('卡名', 0, fn)` （abilityIndex 通常是 0）
- v2306_meta_pokemon.ts 曾犯此錯誤導致 21 個特性註冊全部 dead，於 v2.94 修正

**禁止**：直接寫 `ABILITY_EFFECTS.set('卡名|特性名', fn)`。

**Audit 工具**：
```bash
grep -rn "ABILITY_EFFECTS\.set\('[^|]\+|[^0-9]" src/lib/game/effects/
```
應該無 match。若有 match，那條註冊是 dead code。

### Rule 7: 嚴禁簡化實裝

嚴禁「假裝實裝」的簡化做法。每張卡必須**嚴格按官方卡面文字實裝**。

常見違規模式：
- 卡面要求「附於這隻寶可夢身上」絕對不能寫成「加到手牌」
- 卡面要求「擲幣決定」絕對不能寫成「50% 機率」隨機判定
- 卡面要求「玩家選擇」絕對不能寫成「自動選 HP 最低」
- 卡面要求「自由分配」絕對不能寫成「全部附給戰鬥場」

遇到引擎不支援的機制：
- 標記 `// [deferred] <reason>` 並在 commit msg 回報
- **絕不能用「看起來像有實裝」的方式糊弄玩家**

**Audit 工具**：
```bash
grep -rn "// .*\(簡化\|stub\|TODO\|未實裝\)" src/lib/game/effects/
```
找到的每一筆都需逐一審查；若是真正簡化、需重新實裝為完整版，並從註解移除「簡化」字樣。

### Rule 7b: G 標卡一律跳過，不實裝（audit script 預設排除）

`docs/AI_GENERIC_HANDOFF.md` §2 已記載，但 v3.70 audit 沒搜到 docs/ 子目錄、誤把 G 納入而花一整批工實裝 22 張 G 卡（壞處：浪費版本；好處：對 H/I/J 標環境玩家無實質影響、不會 break 任何東西）。

**規則**：
- 凡 `card.regulationMark === 'G'` → audit / 實裝 / 牌組驗證一律當「不在合法範圍」。
- 牌組構築 gate 已有處理（`STANDARD_REPRINT_LEGAL_NAMES` 例外清單 + 同名跨版本檢查）。
- 例外：G 標基本能量 + 神奇糖果等 `STANDARD_REPRINT_LEGAL_NAMES` 內的卡（v3.61–v3.63 處理過）。

**Audit script 模板**：

```python
# 標準環境 = H + I + J（G 已輪出）
STD_MARKS = {"H", "I", "J"}  # ← 不要把 G 加進來
```

v3.70 已用同個 script 順手清掉幾個 print-variant string-match bug，那部分保留有效。

### Rule 7c: 規則解讀 / 卡面討論前必須查 static/cards 原文，禁止憑記憶或腦補

每張卡的原文文字（rulesText / abilities.text / attacks.effect）都在 `static/cards/*.json`。**任何「這張卡是怎麼運作的」「這個機制應該怎麼修」「這條規則該怎麼解讀」的判斷之前，必須先 grep / read JSON 拿到完整原文**，再做判斷。

`docs/AI_GENERIC_HANDOFF.md` §1 已寫過「實作卡片前必須查 JSON」，但歷史上多次失誤集中在「audit / 規則解讀 / AI 決策邏輯」場景 — 那些情境沒新增卡片，只是改邏輯，agent 容易跳過查證步驟憑記憶說話。

**現實災難案例**：

| 版本 | 幻覺 | 真相（卡面） | 後果 |
|---|---|---|---|
| v3.71 audit | 「極限腰帶 = HP +50（如同 ex 戴護身符）」 | 極限腰帶 = 攻擊 +50 點傷害 對對手戰鬥場 ex（**進攻** buff） | 整個 P0 修法方向誤判 |
| v3.71 audit | 「豪華斗篷 = HP +90 對非 rule-box」 | 豪華斗篷是 **G 標**（已輪出，依 Rule 7b 跳過） | 拿輪出卡當佐證 |
| v3.71 audit | 「龍屬性有弱抗倍率」 | 龍屬性無弱點也無抵抗力 | 多算了一條不存在的邏輯路徑 |
| v3.14 → v3.711 | 「願增猿｜腎上腺腦力 卡面『最多 3 個』= 玩家選 1~3」 | 「最多 3 個」是上限（cap），實際 amount = min(source.damage, 30) 全搬，無 picker | 加了錯的 modal-choice picker；v3.71 又在錯的 picker 上做最佳化；v3.711 兩個都 revert |

**強制流程**：

凡是要動以下任一類程式碼**之前**，先 grep / Read `static/cards/*.json`：
- 卡片實裝 / regA / regPre / regPost / reg / regR
- AI 決策邏輯（要參考某張卡的招式 / 特性 / cost / damage）
- audit script（要過濾或對比某類卡面文字語意）
- 規則解讀討論（用戶問「這張卡這樣做對嗎」）
- 修 bug 時要確認「卡面到底寫什麼」

**特別注意語意關鍵詞**（PTCG 規則文字常見誤譯）：

| 文字 | 常見錯讀 | 正確語意 |
|---|---|---|
| **最多 N 個** | 玩家選 1~N | 上限 N，全搬 min(實際, N) |
| **若希望** | 一律觸發 | yes/no binary，由 actor 決定要不要做 |
| **直到出現反面** | 固定擲幣 N 次 | 反覆擲到反面為止（可能擲 0~∞ 次） |
| **選擇 1 張** | 自動隨機 1 張 | actor 必須選擇（picker） |
| **將 X 改放於 Y** | 玩家可以選量 | 一次性整批轉移 |
| **每 1 個 +N** | 直接加 N | 依數量乘倍率（damage += count × N） |
| **不會放置傷害指示物** | 不會受招式傷害 | 招式傷害正常 +0，但傷害指示物 placement 機制（如 咒詛炸彈）被擋 |
| **附加效果** | 任何效果 | 特定指 defender 身上由特性 / 道具 / 上回合招式留下的減傷 / 反傷 flag |

**Audit 工具**：

```bash
# 查單張卡的所有 prints + 完整原文
grep -A 60 '"name": "願增猿"' static/cards/*.json
# 或用 Python helper（讀 JSON 結構化輸出）
python3 -c "
import json, glob
for f in sorted(glob.glob('static/cards/*.json')):
    for c in json.load(open(f, encoding='utf-8')):
        if c.get('name') == '願增猿':
            print(c.get('setCode'), c.get('regulationMark'), c.get('abilities'))
"
```

凡是違反此規則的失誤都應該回過頭來把這條 audit 個案補成新的「現實災難案例」。

### Rule 8: 揭示資訊（addLog vs addPrivateLog）必須嚴格按卡面文字

PTCG 規則：實體桌上「給對手看過」是防作弊驗證機制——對手要確認搜出來的卡符合 filter 限制（『寶可夢』『支援者』『基本能量』『進化寶可夢』等）。線上對戰用 log 取代這個機制，所以**揭示資訊規則直接決定 log 該用 addLog 還是 addPrivateLog**。

| 卡面文字 | log 寫法 | 對手看到 |
|---|---|---|
| 含「給對手看過」/「在給對手看過後」/「給對手確認後」 | `addLog(state, '搜到：A、B 加入手牌', idx)` | 完整卡名 |
| 不含上述任何字樣（如親送無人機任拿型） | `addPrivateLog(state, privateMsg, publicMsg, idx)` | 只看到 N 張卡的張數 |

**違反此規則 = PTCG 規則 bug**，因為線上版透過 log 取代實體驗證機制。對手看不到具體卡名 = 等於玩家可以在實體桌上「不給對手看就直接抓進手牌」，違反基本公平性。

需揭示的卡（不完全清單）：高級球 / 黑暗球 / 甜蜜球 / 超級信號 / 大師球 / 訂購盒 / 幫忙鈴 / 勝利之證 / 招式學習器機 / 派帕 / 杜若 / 正輝的輸送 / 吹火人 / 火箭隊的超級球 / 沙儷 / 卡娜莉 / 風扇呼喚 / 小剛的發掘 / 振翅高飛 / 集客 / 殺手鐧捕捉 / 百花齊放 / 搜尋寶石 / 王者呼聲 / 金屬信號 / 進化指引 / 收集香氣 / 毛象搬運 / 四季變換 / 旅途牽絆 / 貪慾點餐 / 夜光標誌 / 臨場選擇 / 能量輸送 / 能量回收 / 能量回收器 / 能量輸送PRO 等。

不揭示的卡（卡面真的沒有「給對手看過」字樣）：親送無人機（任拿 1 張）。

**Audit 工具**：
```bash
# 1. JSON 找有「給對手看過」的卡名清單
python3 -c "import json,glob
for fp in glob.glob('static/cards/*.json'):
    data=json.load(open(fp,encoding='utf-8'))
    if not isinstance(data,list): continue
    for c in data:
        for kind in ('abilities','attacks'):
            for ab in (c.get(kind) or []):
                if '給對手看過' in (ab.get('effect') or ''):
                    print(c.get('name'),'|',ab.get('name'))"

# 2. ts code 找用 addPrivateLog 的所有位置
grep -rn "addPrivateLog" src/lib/game/effects/

# 3. 交叉比對：在 1. 但用 addPrivateLog → 違規；不在 1. 但用 addLog 公開卡名 → 違規
```

新實裝有「搜牌加手」的卡時：先檢查 JSON 是否含「給對手看過」，再決定 log 工具。

### Rule 9: 特性按鈕 gate — 條件未滿足時 UI 不能顯示按鈕

卡面有觸發條件的特性，**必須在 `getUsableAbilities()` 加 gate**，不滿足時不回傳此 ability，UI 才不會顯示按鈕。

不能依賴 fn 內部的 `if (!條件) return addLog(state, '無法使用', idx)` — 那會讓玩家點完按鈕才看到「無法使用」訊息，且按下若觸發 supporter / item 消耗已不能取消（玩家流失資源），這是無法接受的壞 UX。

**常見觸發條件 → gate pattern**：

| 卡面文字 | gate 寫法 |
|---|---|
| 「從備戰區放置於戰鬥場時」/「移到戰鬥場時」 | `if (player.active?.iid !== pk.iid \|\| !player.active.movedToActiveThisTurn) return;` |
| 「從手牌使出這張卡並完成進化時」 | 加進 `ON_EVOLVE_FROM_HAND_ABILITIES` 自動觸發；或 `if (!pk.evolvedThisTurn \|\| !pk.playedFromHand) return;` |
| 「進化（成這張卡）時」 | `if (!pk.evolvedThisTurn) return;` |
| 「從手牌將這張卡放置於備戰區時」 | 加進 `ON_PLAY_FROM_HAND_ABILITIES` 自動觸發；或 `if (!pk.playedFromHand) return;` |
| 「若這隻寶可夢在戰鬥場」 | `if (player.active?.iid !== pk.iid) return;` |
| 「身上附有 X 能量時」 | `if ((countEnergy(pk, pool).get('X') ?? 0) < 1) return;` |
| 「HP 全滿時」 | `if (pk.damage > 0) return;` |
| 「HP 為 X 以下時」 | `if (pk.damage < HP - X) return;` |
| 「對手場上有 X 時」 | `if (!opponent.active && opponent.bench.length === 0) return;` |
| 「牌庫上方 N 張」/「牌庫不為空」 | `if (player.deck.length < N) return;` |
| 「手牌至少 1 張 X」 | `if (!player.hand.some(c => /* X */)) return;` |
| 「只有在自己的最初回合」 | `if (state.turn > 2) return;`（先攻 turn 1 / 後攻 turn 2 都算最初回合） |

**範例 pattern（仿 v2.93b 潔淨支援 / v2.96 振翅高飛）**：
```ts
if (ab.name === '振翅高飛') {
  if (player.active?.iid !== pk.iid) return;
  if (!player.active.movedToActiveThisTurn) return;
  if (player.deck.length === 0) return;
}
```

**Audit 工具**：
```bash
# 1. JSON 找有觸發條件的特性
python3 -c "import json,glob
P=['若這隻寶可夢在戰鬥場','從備戰區放置於戰鬥場時','移到戰鬥場時',
   '從手牌使出這張卡並完成進化時','從手牌將這張卡放置於備戰區時',
   '若這隻寶可夢身上附有','HP 全滿','HP為','只有在自己的最初回合']
seen=set()
for fp in glob.glob('static/cards/*.json'):
    data=json.load(open(fp,encoding='utf-8'))
    if not isinstance(data,list): continue
    for c in data:
        for ab in (c.get('abilities') or []):
            t=ab.get('effect') or ''
            if any(p in t for p in P):
                k=ab.get('name')
                if k in seen: continue
                seen.add(k); print(c.get('name'),'|',k)"

# 2. engine.ts 已 gate 的特性集合
grep -oE "ab\.name === '[^']+'" src/lib/game/engine.ts | sort -u

# 3. 在 1. 但不在 2. → 缺 gate
```

修補後玩家不滿足條件時看不到按鈕，乾淨；點擊不會浪費資源。



### Rule 10: pendingPrizes 必須走 addPendingPrize() helper

v2.98 重構：`pendingPrizes` 從 `number` 改為「兩個 number 的 tuple」 [P1 owed, P2 owed]。

**所有「KO 後累計獎賞」**必須走 `addPendingPrize(state, ownerIdx, n)` helper，禁止：
- 直接 `prizes.slice(0, n)` + `hand: [...prev, ...taken]` 自動派發到手牌
- 直接 spread `{ ...s, pendingPrizes: ... }` 寫入欄位

**唯一例外**：`engine.ts` 的 `TAKE_PRIZES` action handler — 那裡才能直接讀寫 tuple。

**為什麼**：v2.98 之前，5 處（自爆 KO / 反彈 KO / 冰冷之帳 / 棄世猴同命戰鬥 / 瘋癲攻擊自殺）
直接派發給對手寶可夢（prizes.slice + hand 拼裝），無視「對手必須 click 取獎」的玩家驗證。
tuple 化後雙方各自待領，UI 都顯示按鈕，符合實體 PTCG「贏家自己抽」流程。

**Audit 工具**：
```bash
grep -rn "pendingPrizes:" src/lib/game/effects.ts src/lib/game/effects/ src/lib/game/engine.ts \
  | grep -v "addPendingPrize\|getPendingPrize\|hasAnyPendingPrize" \
  | grep -v "TAKE_PRIZES handler"
```
應該無 match（除引擎 createGame 初始化與 TAKE_PRIZES handler）。



### Rule 11: ANY 既有檔案改用 Edit 工具都可能被 mount-truncated（不只是大檔案）

**閾值不可預測** — v2.993 的 effects.ts (680KB)、+page.svelte (140KB) 全被截，
v2.994 的 mega_decks.ts (**只有 36KB**) 和 v2500_i_wave3b_discard.ts (**只有 12KB**)
也都被截斷。**結論：無論檔案多小，任何 Edit/Write 工具對既有檔案的修改都可能 silently
truncate 至 HEAD 大小，超出部分被裁掉。**

**症狀**：用 Edit 工具修改後，`wc -c` 顯示與 HEAD blob 完全一致（同樣 size），
但內容卻不同 — 因為 mount layer 把 Write 出來的位元組裁掉到 HEAD 大小，
任何超出 HEAD 大小的新增內容會被切掉，等於 silently 丟失程式碼。

**v2.993 / v2.994 踩坑紀錄**：
- v2.993: Edit 工具改了 effects.ts、items_misc.ts、+page.svelte、pokemon_search.ts、v172_hij_batch.ts、lopunny_*.ts 等 6 個檔案後，全部被截斷至 HEAD 大小
- v2.994: Edit 工具改了 mega_decks.ts (36KB) — 也被截斷，導致 tsc 報「) expected」（因檔尾切掉了），最後用 Python pipeline 才修好

**檢測方式（push 前驗證）**：
```bash
python3 -c "
import os, subprocess
files = ['src/lib/game/effects.ts', 'src/routes/+page.svelte', ...]
for p in files:
    head = subprocess.run(['git','cat-file','-p',f'HEAD:{p}'], capture_output=True).stdout
    disk = open(p,'rb').read()
    head_v = head.count(b'<NEW_VERSION_TAG>')
    disk_v = disk.count(b'<NEW_VERSION_TAG>')
    truncated = len(disk) <= len(head) and disk_v > 0
    print(f'{p}: HEAD={len(head)} disk={len(disk)} new_marker={disk_v} truncated={truncated}')
"
```
（替換 `<NEW_VERSION_TAG>` 為這次新增的標記，例如 `v2.993`）。
若有 `truncated=True` 出現，**必須**用 Python pipeline 從 HEAD blob 重建。

**正確 workflow**：
1. **任何既有檔案的修改 → 一律走 Python pipeline**（不論大小）— 用 `head_blob()` + `str.replace` + `safe_write`
2. **創建全新檔案 → Write 工具 OK**（沒有 HEAD 可以參考截斷）
3. push 前一律透過 `git cat-file -p HEAD` 驗證內容（不是用 disk read）

**例外**：版本字串改變（如 `2.996` → `2.997`）byte 數一樣時 disk size = HEAD size 是
正常的，不是截斷。truncated 判斷需配合「應該新增的 marker 是否存在」。

### Rule 11b: Edit 工具縮短字串時可能留 NUL byte padding（v3.721 災難）

不僅 mount-truncate 那種大檔截斷問題（Rule 11）— 連把短字串改成更短的字串時也可能踩。v3.72 把 `VERSION = '3.712'` 改成 `VERSION = '3.72'`（少 1 byte），Edit 工具沒做正確 file size shrink，檔尾留下 1 個 `\x00` NUL byte。

**症狀**：
- `tsc --noEmit` 通過（lexer 把 NUL 當 EOF）
- `svelte/compiler.compile` 通過（同上）
- `vite build` → `svelte-check` → svelte preprocessor 走 TS lexer 時報 `Invalid character`，build 失敗
- GitHub Actions 顯示 `Process completed with exit code 1`

**修法**：Python `content.rstrip(b'\x00').rstrip(b'\n') + b'\n'` + safe_write。

**Pre-push 驗證必加項**：

```bash
# 對所有改過的 .ts / .svelte / .js 確認無 NUL byte
for f in $(git diff --name-only HEAD); do
  if grep -q $'\x00' "$f"; then
    echo "X $f contains NUL byte!"
  fi
done
```

或 Python:

```python
for path in changed_files:
    with open(path, 'rb') as f:
        assert b'\x00' not in f.read(), f"{path} has NUL byte"
```

**為什麼這條值得獨立成鐵律**：tsc / svelte-parse 都不抓，過了所有「本地驗證」但 GitHub Actions 必炸。這個 silent 漏網是最危險的失敗模式 — 改一行小字串應該萬無一失，卻能把整個 deploy 炸掉。

### Rule 11c: Edit/Write 對既有檔的「中段截斷」失敗模式（v5.008 災難）

Rule 11 把 Edit/Write 截斷描述成「truncate 至 HEAD size」— v5.008 揭露了更陰險的另一種模式：
**中段截斷（mid-stream truncation）** — 檔案 size 看起來正常甚至略大，但 Edit point 之後的內
容被 silently 丟掉。

**v5.008 事故全紀錄**：
- 用 Edit 工具把 `src/routes/game/+page.svelte` 的 `.manual-code` CSS 區塊改寫，加 v5.008
  新樣式 ~40 行
- Edit 報告「success」，`tsc --noEmit` 通過 exit=0
- push 後 GitHub Pages build 失敗
- 比對 git diff 才發現：從 `.pv-overlay` 開始的 130 行 CSS（含 `.pv-close` / `.auth-modal`
  / `.auth-tabs` 等）全部消失，檔尾停在 `z-index: 100;` 沒有 `}`、沒有 `</style>`
- 檔案 size：HEAD 549,151 bytes → Edit 後 549,152 bytes（差 1 byte，**沒被截到 HEAD size**，
  Rule 11 audit 抓不到）
- vite-plugin-svelte 找不到 `</style>` → fatal build error

**為什麼 tsc 沒抓**：`tsc --noEmit` 只 type-check `.ts` / `.svelte` 的 `<script>` 區塊，不
解析 `<style>` 區塊的 CSS。`<style>` 缺 `</style>` tsc 完全看不到。

**為什麼 svelte-check 沒抓**：本地沙箱有 binary 相容問題跑不起來；正常環境會抓但很慢。

**為什麼比例高發於 game/+page.svelte**：該檔 549KB，是 repo 最大的單一 source file。任何
對它的 Edit 都應該優先用 Python pipeline。

**檢測方式（push 前必跑）— 適用於 .svelte / .html 含 `<style>` 或 `<script>` tag 的檔案**：

```python
# 對所有改過的 .svelte / .html 確認標籤對稱
for path in changed_svelte_html_files:
    with open(path, 'rb') as f:
        content = f.read()
    # <style>...</style> 對稱
    style_open = content.count(b'<style')
    style_close = content.count(b'</style>')
    assert style_open == style_close, f'{path}: <style>={style_open} </style>={style_close}'
    # <script>...</script> 對稱（不含 <script src=...> module link）
    # 略 — Svelte file 通常正好 1 對
```

**更可靠的 tail anchor check**：

```python
# 對 game/+page.svelte 這種大檔，確認結尾有 expected sentinel
TAIL_ANCHORS = {
    'src/routes/game/+page.svelte': b'</style>',  # 最末必須是 </style>
    'src/routes/+page.svelte': b'</style>',
    'oracle-admin/admin.html': b'</html>',
    'oracle-admin/server_admin_patch.js': b'// === ORACLE ADMIN PATCH END ===',
}
for path, anchor in TAIL_ANCHORS.items():
    if not os.path.exists(path): continue
    with open(path, 'rb') as f:
        tail = f.read()[-2000:]  # 最後 2KB
    assert anchor in tail, f'{path} tail missing {anchor!r} — file truncated?'
```

**正確 workflow**（重申 Rule 11）：
1. **任何 .svelte / .ts / .html / .sh 既有檔的修改 → 一律走 Python pipeline**（用 git HEAD blob
   + `str.replace` + `safe_write`）— 不用 Edit/Write
2. **跑 tsc 還不夠** — 大檔的 `<style>` 區塊 tsc 不檢查
3. **必跑 tail anchor check** + `<style>` 對稱 check（grep -c）
4. **理想 workflow**：寫一個 `scripts/pre-push-audit.py` 含上述所有 check，每次 push 前 run

**Rule 11 vs Rule 11c 差別**：
- Rule 11: 「Edit 後 disk size <= HEAD size 且有新內容」→ 整尾截斷至 HEAD size
- Rule 11c: 「Edit 後 disk size 接近正常」但**中段內容遺失** → 不靠 size 抓，要靠標籤對稱 / tail anchor


### Rule 11d: JSON 檔（含 static/cards/*.json）改中文字串也會中段截斷（v5.022 災難）

**症狀**：玩家點「開始演練」→ 卡在「載入卡池中...」永遠轉圈，網頁 console 看不到明顯錯誤，伺服器 log 完全正常（PM2 online、mongo connected、match-record 持續寫入）。**這個錯誤模式最危險，因為「伺服器看起來健康，但所有玩家都用不了客戶端」**。

**v5.022 事故全紀錄**（2026-05-22 13:35 部署 → 玩家 1 小時後爆量回報「卡住」）：

1. 用 Edit 工具改 `static/cards/M5.json` 的兩個小字串：
   - 卡片 effect 文字內把「閃電能量」改成「閃電【雷】能量」（line 1025）
   - 另一張卡 effect 文字內把「暗影惡能量」改成「暗影【惡】能量」（line 2305）
2. 兩個 Edit 都報告「success」、Read 回去看內容也正確
3. `python3 -c "import json; json.load(open('M5.json'))"` 此時跑會通過（檔案 size 還未 truncated）
4. 後續再跑一段 Python pipeline + 一段 finish_v5022.py：
   - `safe_write` → 不關 Edit 的事
   - `git hash-object -w static/cards/M5.json` → 把當下 disk 內容算 hash 寫進 git object store
5. **但中間某個時間點**（很可能是 Edit 工具最後的 sync 步驟落後 / mount layer 觸發 truncate），disk 上的 M5.json 在 `"regulationMa` 後面就被切掉了 — JSON 解析失敗
6. 後續 finish_v5022.py 的 `git hash-object` 把**已破損的 disk 檔**算 hash → commit 進去 → **git 端也記載破損版本**（rollback 拿回來的也是壞的）
7. CI build 完 → CDN 收到壞 JSON → 任何玩家點開始演練都卡死

**為什麼這條值得獨立成鐵律**：
- Rule 11c 講的是 `.svelte` `.ts` `.html` 大檔的中段截斷，預設用「tail anchor + `<style>` 對稱」抓。
- JSON 沒有 `</style>` 或 `</html>` 這種 obvious tail anchor，但有 `]` 或 `}` 結尾。
- Rule 11/11c 的「優先用 Python pipeline」是針對「大檔」的建議，玩家很容易誤判「JSON 改個小字串應該安全」就用 Edit — 結果還是炸了。
- **截斷的破壞範圍是 100% 玩家** — JSON parse 失敗，整個卡池載入失敗，全站停擺。Server 完全沒事讓 ops debug 走錯方向。
- **git 也會被污染** — 壞檔被 commit 進 history，看起來像「我推上去的版本」實際是壞檔。

**強制流程**：

任何對 `static/cards/*.json` 的改動（含中文字串、英文字串、欄位增減、卡片新增），**一律走 Python pipeline**，不再用 Edit 工具：

```python
# 從 git HEAD blob 取乾淨原始檔（避免 mount stale）
import subprocess, json, os
orig = subprocess.run(['git', 'show', 'HEAD:static/cards/M5.json'],
                     capture_output=True, check=True).stdout
text = orig.decode('utf-8')

# 純 str.replace 套修改
text = text.replace('"name": "閃電能量",', '"name": "閃電【雷】能量",', 1)
text = text.replace('附有「閃電能量」', '附有「閃電【雷】能量」', 1)

# parse 驗 JSON 合法（在記憶體內！別寫到 disk 再讀）
data = json.loads(text)
assert isinstance(data, list) and len(data) > 0, 'M5.json shape broken'

# safe_write
new_bytes = text.encode('utf-8')
fd = os.open('static/cards/M5.json', os.O_WRONLY | os.O_TRUNC | os.O_CREAT, 0o644)
os.write(fd, new_bytes); os.fsync(fd); os.close(fd)

# 再從 disk 驗一次（確認沒被 mount layer 截斷）
with open('static/cards/M5.json', 'rb') as f:
    disk = f.read()
disk_data = json.loads(disk.decode('utf-8'))
assert len(disk_data) == len(data), f'disk truncated: orig {len(data)} vs disk {len(disk_data)}'
```

**Pre-push 必跑 audit**（pre-push-audit.py 標準項目）：

```python
import json, glob, sys
fails = []
for fp in glob.glob('static/cards/*.json'):
    try:
        with open(fp, 'rb') as f:
            data = json.load(f)
        if not isinstance(data, list):
            fails.append(f'{fp}: not a list')
        elif len(data) == 0:
            fails.append(f'{fp}: empty list')
    except json.JSONDecodeError as e:
        fails.append(f'{fp}: parse error at {e.lineno}:{e.colno}: {e.msg}')
if fails:
    print('\n'.join(fails)); sys.exit(1)
print(f'All {len(glob.glob("static/cards/*.json"))} JSON files OK')
```

這個 check 5 秒內可跑完，**任何 push 前必跑**。M5.json 改完跑這段就會立刻 catch 截斷，不會推上去。

**Rule 11 / 11c / 11d 差別整理**：

| Rule | 檔案類型 | 截斷模式 | 偵測方式 |
|---|---|---|---|
| 11 | 大檔（>100KB） | 全尾截斷至 HEAD size | size 比對 + 新 marker 缺失 |
| 11b | 任何檔（縮短字串） | 檔尾 NUL byte padding | `b'\x00' in content` 檢查 |
| 11c | `.svelte` / `.ts` / `.html` | 中段截斷（標籤遺失） | tail anchor + `<style>` 對稱 |
| 11d | `.json`（特別是 static/cards/） | 中段截斷（檔尾 cut off） | `json.load()` parse |
| 11e | **Push script 自身** (patch_v*.py / push_v*.py) | Edit 增量改 script 自身會被截斷 | 一次性 heredoc 完整寫入，禁止 Edit 增量 |

**關鍵教訓**：

> Edit 工具改任何「資料檔」（JSON、YAML、CSV、SQL dump 等）都當作「可能截斷」處理。Python pipeline 是唯一安全路徑。改完 disk 後 **必須再 `json.load()` 從 disk 讀回來驗一次** — 不能信「Edit 報告 success」、不能信「剛在記憶體 parse 過的 text」。

---

### Rule 11e: Push script 自身寫法 — 一次性 heredoc，不用 Edit 增量改

v5.022 自食其果案例：用 Edit 增量改自己的 push_v5022.py 加新 replace 段時尾巴被截斷（Rule 11c 套到 script 自身上）。整段 push 流程崩潰。本 session（v5.029~v5.052）全程遵守此規則沒踩到。

**正確寫法**（heredoc marker 用獨特字串）：

```
cat > /tmp/patch_NNN.py << 'MY_UNIQUE_MARKER'
... 整段 Python script 一次寫完 ...
MY_UNIQUE_MARKER
python3 /tmp/patch_NNN.py
```

每次 push 都重寫整段 script — heredoc 是一次性寫入，繞過 Edit 截斷風險。

**禁止寫法**：
- 已存在的 patch_NNN.py 用 Edit 增量加 replace 段
- Write tool 覆寫某段（可能截斷）

**heredoc marker 衝突 trap (v5.052 踩到)**：bash heredoc end marker 比對寬鬆 — script 內含的字面字串只要等於 marker 就會被誤判 end。例：marker 用 PYEOF 但 docstring 內也寫 PYEOF → 提早結束 heredoc，後面 Python code 被當 shell command 執行 syntax error。**對策：用獨特 marker（如 MY_UNIQUE_MARKER），或改用 Write tool 直接寫檔避開 bash 解析**。

**驗證**：script 寫完後 `wc -l /tmp/patch_NNN.py` 或 `tail -3` 確認 EOF 完整。

---

### Rule 12: Wave/cards 子檔案禁止 module top-level 對 effects.ts 內 Map 做 .set()

**症狀**: 瀏覽器 console 報 `ReferenceError: Cannot access 'go' before initialization`
（minified 變數名），整個 game 頁載入時 500，使用者進不去對戰演練。

**根因**: 子檔案（如 `cards/v2999_g3_wave1.ts`）想對 effects.ts 內的 `PASSIVE_ATTACK_BONUS`
等 Map 做 `.set()` 註冊。子檔案的 import + effects.ts 的 import 形成**循環依賴**:
- engine.ts → effects.ts → v2999 → effects.ts (PASSIVE_ATTACK_BONUS)

ESM 評估順序: engine.ts 載入 → effects.ts 開始評估 → effects.ts top imports 讓 v2999
模組先載入 → v2999 module body 執行（包含 .set() 呼叫）→ 但此時 effects.ts body 還沒
跑到 `export const PASSIVE_ATTACK_BONUS = new Map(...)` 那行，所以 PASSIVE_ATTACK_BONUS
是 TDZ（temporal dead zone）→ `.set is not a function` TypeError → effects.ts 整個
模組 init 失敗 → 任何依賴 effects.ts 的檔案都崩潰。

**v2.999 / v2.9991 / v2.9992 踩坑紀錄**:
- v2.999 直接寫 `PASSIVE_ATTACK_BONUS.set(...)` 在 v2999 module top-level → 推上去整個
  game 頁 500
- v2.9991 把 effects.ts 內 v2999 的 `import` 從 L362 移到 L13867（檔案末尾）→ **沒解決**
  因為 ESM imports 會 hoisted，無論 source 寫第幾行都是先評估
- v2.9992 真正修法: 把 v2999 內 3 個 `.set()` 包進 `export function registerV2999G3W1Passives()`，
  effects.ts 在自己 body 末端（Map 已初始化後）呼叫此函式 → 正常運作

**禁止寫法**:
```ts
// ❌ v2999_g3_wave1.ts (子檔案)
import { PASSIVE_ATTACK_BONUS } from '../../effects';

PASSIVE_ATTACK_BONUS.set('憤怒穴', ...);  // ← 在 module top-level 直接呼叫
```

**正確寫法（register pattern）**:
```ts
// ✅ v2999_g3_wave1.ts
import { PASSIVE_ATTACK_BONUS } from '../../effects';

let _registered = false;
export function registerV2999G3W1Passives(): void {
  if (_registered) return; // idempotent
  _registered = true;
  PASSIVE_ATTACK_BONUS.set('憤怒穴', ...);
  PASSIVE_ATTACK_BONUS.set('原始心得', ...);
  PASSIVE_ATTACK_BONUS.set('大晴天', ...);
}
```

```ts
// ✅ effects.ts (在自己 body 末端呼叫)
import { registerV2999G3W1Passives } from './effects/cards/v2999_g3_wave1';
// ... lots of code including export const PASSIVE_ATTACK_BONUS = new Map(...) ...
// 在檔案末尾:
registerV2999G3W1Passives();
```

**為什麼這樣可行**:
1. ESM hoist v2999 import → v2999 module body 執行（只宣告函式，沒呼叫 .set()）✓
2. effects.ts body 跑到 `PASSIVE_ATTACK_BONUS = new Map(...)` → Map 初始化 ✓
3. effects.ts body 末端呼叫 `registerV2999G3W1Passives()` → 此時 Map 已是真物件，`.set()` 成功 ✓

**適用範圍**: 任何 `cards/*.ts` 子檔對 `PASSIVE_xxx`、`ABILITY_EFFECTS`、`TRAINER_EFFECTS`、
`STADIUM_EFFECTS`、`ON_PLAY_FROM_HAND_ABILITIES`、`ON_EVOLVE_FROM_HAND_ABILITIES`、
`PASSIVE_DAMAGE_REDUCE_COND`、`PASSIVE_COIN_AVOID`、`PASSIVE_KO_RETALIATION`、
`PASSIVE_ON_KO`、`PASSIVE_ON_DAMAGED`、`PASSIVE_PREVENT_PRIZE`、`PASSIVE_ATTACKER_BUFF`、
任何 effects.ts 內的 Map / Set 結構做 `.set()` / `.add()` 呼叫，**一律包進 register
function lazy 註冊**。

**例外**: 用 `regA(name, idx, fn)` / `regPre(...)` / `regPost(...)` / `reg(...)` /
`regG(...)` / `regR(...)` 這些 helper 註冊**沒問題**（即使在 module top-level 呼叫），
因為這些 helper 內部存的 Map（ABILITY_EFFECTS / ATTACK_PRE / ATTACK_POST / TRAINER_EFFECTS
/ TRAINER_GUARDS / RESOLVERS）都在 `_shared.ts` 而非 effects.ts，`_shared.ts` 是純 leaf
module 沒循環依賴，TDZ 不會發生。

---

### Rule 13: GameState 欄位禁用 nested array — Firestore 序列化會失敗

**症狀**: 連線對戰開局後出現「等待對手重抽」畫面 → 又重新丟一次硬幣 → 無限循環，
雙端無法進入 playing 階段。Console 可能看到 `FirebaseError: Function setDoc() called
with invalid data. Nested arrays are not supported`。

**根因**: Firestore 規則「array 元素不能是 array」。任何要寫進 `roomData.gameState`
（即整顆 GameState）的欄位都受此限。常見違規類型：

| 違規 type | 例 | 為什麼炸 |
|---|---|---|
| `[T[], T[]]` | `mulliganRevealedHands: [string[][], string[][]]` | 外層 tuple 是 array，內層 `string[][]` 也是 array → array of array |
| `T[][]` | `damageHistory: number[][]` | array of array，最直接的違規 |
| `[[K, V], ...]` | `Map.entries()` 直接 push | 內層 `[K, V]` 是 array |

**v3.741 / v2.84 兩次踩坑紀錄**:
- v2.84：`supporterTagsUsedThisTurn: [string[], string[]]` → push 失敗 → 修成
  `{ p1: string[]; p2: string[] }` 解決
- v3.741：`mulliganRevealedHands: [string[][], string[][]]` → 完全相同的錯
  **同類問題第二次出現**，修法相同（object 包 flat array）

**禁止寫法**:
```ts
// ❌ tuple of array
mulliganRevealedHands: [string[][], string[][]];

// ❌ direct array of array
boardHistory: CardInstance[][];

// ❌ Map entries
auraEffects: [string, number][];
```

**正確寫法（pattern A：per-player object）**:
```ts
// ✅ object 包兩個 flat array
supporterTagsUsedThisTurn?: { p1: string[]; p2: string[] };
```

**正確寫法（pattern B：joined string + parse 時 split）**:
```ts
// ✅ 內層 array 用 delimiter join 成單一 string
mulliganRevealedHands?: { p1: string[]; p2: string[] };
//   每元素例：'cardA|cardB|cardC|cardD|cardE|cardF|cardG'
//   parse 時：hands.map(s => s.split('|'))
```

**正確寫法（pattern C：indexed object）**:
```ts
// ✅ 多層用 object 取代陣列
playerHistory: { p1: Record<string, string[]>; p2: Record<string, string[]> };
```

**Audit 方法 — 新增 GameState 欄位前自我檢查**:

```bash
# 1. 看 types.ts 是否有可疑類型
grep -nE ':\s*\[.*\[\]|:\s*\w+\[\]\[\]' src/lib/game/types.ts

# 2. 任何 [X[], Y[]] / X[][] / [[K,V]] 都是高風險，需要包成 object 結構
```

**為什麼這條容易被忘**:
- 本地測試（無 Firestore）完全沒事 → tsc / svelte-check / npm run build 都過 → 看不出問題
- 只有實際連線對戰時才會炸 → 容易在開發階段漏掉
- 錯誤訊息只在 console / Firestore SDK 內部，玩家看到的是「卡住、無限循環」這種模糊症狀

**檢查清單 — 任何 GameState type 改動都跑一遍**:
- [ ] 新增的欄位 type 是否含 `[][]` 或 tuple 內含 array？→ 改 object pattern
- [ ] 是否 push 到 Fir

---

## Rule 18: 讀對手寶可夢特性必須用 hasActiveAbility helper

**強制要求**：所有「對手戰鬥位是否擁有指定 ability」邏輯都要用 `hasAbilityOnActive(state, oppIdx, pool, '特性名')` helper（在 `v3001_g3_wave3.ts` 內 export）。**禁止 inline check**：

```ts
// ❌ 禁止 — inline check，未來「對手特性消除」機制新增時容易漏改
if (oppAct && !oppAct.abilityNullifiedThisTurn) {
  const card = pool.get(oppAct.cardId);
  if (card?.abilities?.some(a => a.name === 'X')) { ... }
}

// ✅ 正確 — 走 helper，未來新增 nullification 邏輯只改 helper 1 處
if (hasAbilityOnActive(state, oppIdx, pool, 'X')) { ... }
```

**為什麼**：對手戰鬥位特性會被多個機制壓制（招式版暗夜羽擊、passive 振翼髮、火箭隊監視塔、未來會加的 X）。inline check 每次都得手動覆蓋所有 nullification 機制，每加一個新機制就要全 codebase audit。helper 內部統一處理，零維護成本。

**起源**：v5.220 修了濕氣，但漏修同樣被暗夜羽擊壓制的爆大身軀/瞪眼效用/海之詛咒/威迫目光 → v5.221 補修 → v5.222 refactor 改用 helper 統一處理。

**v5.224 擴充**：不只「對手戰鬥位是否擁有某特性」要走 helper，**任何「對手場上特性 holder 提供保護」的 iterate 邏輯**（field-ability 類如花之帷幔/抵抗之幕/球形盾牌/廣域堡壘；self-ability 類如化隱/全能硬殼/緊張感/融合為雪）每一筆 holder 都要透過 `isAbilityHolderEffective(state, inst, card, ownerIdx, abilityName, location, pool)` 過濾。helper 統一處理招式版+passive 暗夜羽擊+海兔獸黏著束縛+abilityNullifiedThisTurn 等所有「特性消除」機制。

```ts
// ❌ 禁止 — iterate 沒檢查 holder 是否被壓制
const hasField = [active, ...bench].some(c => pool.get(c.cardId)?.abilities?.some(a => a.name === 'X'));

// ✅ 正確 — 每筆 holder 都過 isAbilityHolderEffective
const hasField = allHolders.some(({ inst, loc }) => {
  const card = pool.get(inst.cardId);
  if (!card?.abilities?.some(a => a.name === 'X')) return false;
  return isAbilityHolderEffective(state, inst, card, ownerIdx, 'X', loc, pool);
});
```

**Audit pattern**:
```bash
# 找所有 inline check 嫌疑（應該 = 0）
grep -rE "abilityNullifiedThisTurn[^|]*abilities\?\.some" src/
```

---

## Rule 19: 首頁 changelog 給玩家看，禁止寫程式碼/檔名/行號/Iron Rules 編號

`src/routes/+page.svelte` 內 `<section class="changelog-section">` 區塊是**公開給玩家看**的版本記錄。內容必須：

**禁止**:
- `<pre>` 程式碼區塊
- `<code>FunctionName</code>` 等英文 identifier（程式名）
- 「`effects.ts L1234`」「`engine.ts L7717`」等檔名 + 行號
- 「Iron Rules: 11/11c/14/15/...」開發者 metadata
- 變數名、API 名、commit SHA、git 指令

**允許**:
- 卡牌名（中文）、招式名、特性名
- 玩家視角的 bug 描述（「XX 招式打不出來」「YY 特性沒生效」）
- 修補影響範圍（「現在可以正常使用」「不會再卡住」）
- 版本號（v5.XXX）+ 簡短說明

**為什麼**:
1. **資安**：程式碼 / 檔案結構 / 內部 API 名稱外洩給玩家或被爬取後可能被 reverse engineering。
2. **可讀性**：玩家不在乎 helper 名稱、行號，只在乎「我之前不能用的招式現在能用了沒」。
3. **專業形象**：commercial-grade 產品的 changelog 都是玩家視角，不是 developer notes。

**開發者 metadata（Iron Rules / 檔名 / 修法細節）寫在哪**：
- commit message
- 本檔案（IRON_RULES.md）
- 長期記憶（spaces/.../memory/）
- 內部文件 / 註解（程式碼 inline comment OK）

**起源**：v5.222 — Wilson 看到 changelog 內 `<code>hasPsyduckDamp</code>` / `engine.ts L2328` 等，要求全面清理 + 訂規。

---

### Rule 22: grep audit 禁 head 截斷 + patch 後必重 grep

**Background**: v5.268 / v5.271 / v5.272 連續 3 個版本誤判「重試徽章 attach 端無 Colorless gate」。每次 grep `TOOL_ATTACH_GATE.set` 看到第一行「核心記憶碟」就下結論「只有這一個」，沒看到 line 753 還有 `TOOL_ATTACH_GATE.set('重試徽章', Colorless)`。Wilson 三次糾正才追到真根因。

**根因**：
1. grep `| head -10` 截斷後，看到「1 match」就決定「沒別人 set」
2. patch 加程式碼改變 line offset 後，沒重新 grep verify，沿用上輪舊判斷
3. multi-version 連續修同一 bug 但仍報「沒修」時，沒退回做 全檔重 audit

**鐵律**：

> 當 audit 「全域註冊機制」(`Map.set` / `regG` / `regPost` / `regPre` / `regA` / `TRAINER_GUARDS` / `TOOL_ATTACH_GATE` / `ATTACK_PRE` / `ATTACK_POST` / `ABILITY_EFFECTS` 等)：
> 1. **禁用 `head -N` 截斷 grep 結果**。預設 `head -250` 或不加 head_limit。
> 2. **先跑 `grep -c` 確認總 match 數**，再決定要不要看全部。
> 3. **patch 改動後若改變了 line 數量，必重新 grep verify**，不可沿用舊判斷。
> 4. **multi-version 連續修同一 bug 但仍報「沒修」時，必須全檔重 audit**，不可假設「之前 audit 完整」。

**反例（v5.268 我犯的錯）**：

```bash
grep -rn "TOOL_ATTACH_GATE.set" src/ | head -10
# 結果只顯示 1 行「核心記憶碟」 → 錯誤結論「沒別人 set」
```

**正例**：

```bash
grep -rc "TOOL_ATTACH_GATE.set" src/  # 先看總數
# 結果: tools.ts: 2 行 → 知道還有 1 行沒看到 → 不加 head, 看完全部

grep -n "TOOL_ATTACH_GATE.set" src/lib/game/effects/cards/tools.ts
# 完整結果: line 733 核心記憶碟 + line 753 重試徽章 ← 真根因
```

**自查觸發**：每次 grep + `head -N` 之前，問自己「會不會漏掉？」如果不確定，先跑 `grep -c` 或 `wc -l`。


---

### Rule 23: 一個修法只能 bump 一個版本號 — 禁拆兩版

**背景**：v5.281~v5.288 連 4 次違反同類問題：

| 修法 | code 版 | changelog 版 | 浪費 |
|------|---------|---------|------|
| 桌墊版 bench-extended v1 (grid-area unset) | v5.281 | v5.282 | +1 版 |
| 桌墊版 bench-extended v2 (long-form grid-area + zoom:1) | v5.283 | v5.284 | +1 版 |
| 桌墊版 bench-extended v3 (zoom 繼承 + flex 平分) | v5.285 | v5.286 | +1 版 |
| 桌墊版 bench-extended v4 (slot fixed 100px) | v5.287 | v5.288 | +1 版 |

Wilson v5.288 質疑：「為什麼一次更新都是 2 個版本？這有必要嗎？一個版本是專門補 changelog？」

**錯誤的擔憂（已糾正）**：之前我擔心「build 失敗 changelog 白寫」所以分兩步驟先 push code 等 build verify 才補 changelog。實際 build 失敗時 code + changelog 都跟著被 revert，不存在白寫。Wilson 看 changelog 是部署（跑 redeploy-oracle.bat）之後的事，不是 GitHub Actions build 通過後才寫。

**鐵律**：

> 每次修 bug / UI / feature，**只能 bump 一個版本號**。`bump version + code change + changelog` 三件事必須在**同一個 Python git plumbing patch + 同一次 push** 完成。

**禁止做法**：
- 先 push code (v5.N) → 等 build verify → 再 push changelog (v5.N+1) → 又一輪 build
- 任何「v5.N+1 補 v5.N changelog」這種 commit message 都是違反

**正確 patch_v5XXX.py 結構**：

```python
# 三個檔案的 hash-object 都要在同一個 commit
shas = {}
shas['src/lib/version.ts'] = hash_object_stdin(ver_txt_with_bumped_VERSION)
shas['src/lib/game/...'] = hash_object_stdin(code_with_fix)
shas['src/routes/+page.svelte'] = hash_object_stdin(home_with_new_changelog_block)

# update-index + write-tree + commit-tree + 寫 refs/heads/main + push
```

**例外**：純 hotfix 修上一版自身的 bug（例如 Rule 1 raw `{}` build 失敗、import path 錯）可以單獨 bump 一個 hotfix 版。但這是「修上一版 bug」不是「補 changelog」，commit message 必須寫清楚根因。

**自查觸發**：寫 `patch_v5XXX.py` 之前問自己「下一版會不會只是補 changelog？」如果會 → 把 changelog 一併放進這版。

關聯：[[feedback-one-version-per-fix]] [[feedback-push-pipeline]] [[feedback-deploy-flow]]

---

## Rule 24: 用 `push <sha>:refs/heads/main` 之後，後續 patch 的 base 必須是**那個 sha**

**事故（v6.126）**：v6.125 因為 mount 上 `.git/HEAD.lock` 殘留且沙盒**無權刪除**
（`rm` → `Operation not permitted`），改用 `git push <commit-sha>:refs/heads/main` 繞過。
這條指令**不會更新本地 ref** —— `git rev-parse HEAD` 仍指向前一版。

v6.126 的 patch script 照慣例用 `git cat-file -p HEAD:<path>` 當 base，
於是讀到的是**兩版之前**的內容，**把 v6.125 的整批改動無聲回捲**。
是 v6.125 的守衛從 9 PASS 掉到 4 PASS 才發現。

**規則**：
1. 只要這一版是用 sha push 的，**下一版的 `base` 一律寫死那個 sha**，不可用 `HEAD:`。
2. push script 的 `commit-tree -p <parent>` 同理，parent 用那個 sha。
3. 每次 patch 完，**跑上一版的守衛**當金絲雀 —— 守衛突然變紅通常不是新 bug，是 base 抓錯。

```python
BASE = '8036faddec8d1f70224eacb048a23ec37f02c140'   # ⚠ v6.126 的 sha，不是 HEAD
def b(p): return subprocess.run(['git','-C',REPO,'cat-file','-p',BASE+':'+p], ...)
```

---

## Rule 25: 枚舉守衛的**掃描器本身**要先被驗證會不會漏

寫「掃全站 → 斷言每個都符合」的守衛時，最大的風險不是斷言錯，是**掃描器根本沒掃到**——
那會產生一個永遠綠燈的安慰劑。連續三版都踩到：

| 版本 | 掃描器的盲點 | 後果 |
|---|---|---|
| v6.124 | regex `/放回牌庫(最)?下方/` 漏掉措辭變體「放回**對手的**牌庫下方」 | 兩張卡完全逃過列管 |
| v6.125 | 「找 `withPending(` 之後第一個 `{`」被 template literal 的 `${` 打亂括號配對 | 光子纜線被漏掉 |
| v6.125 | engine.ts 有直接寫 `return { …, pendingSelection: { … } }`，根本沒有 `withPending` | 力之沙漏被漏掉 |
| v6.126 | 從清單抽 key 的 regex 把**註解裡**的 `'…'` 也算進去 | 誤報「已移除的條目還在」 |

**規則**：
1. **掃描器要有下限斷言**：`ok(scanned.length > N, '只掃到 N 個，掃描器壞了？')`。
   沒有這條，掃描器壞掉時測試會「全部通過」。
2. **卡面 regex 一律當成「會漏」**：官方措辭有變體（「對手的」「自己的」前綴、全形/半形、
   「最多與…相同數量」不是「最多N」）。寫完先把全卡池掃一遍**印出來人工看**。
3. **不要用「往後找第一個 `{`」定位物件**。改以 `effectKey:` 之類的唯一錨點**往回**配對出
   物件開頭（template literal 的 `${…}` 本身成對，回推不受影響）。
4. **剝註解再解析**：`s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/.*$/gm,'')`。
5. 能用**行為端**就別用靜態掃描（跑真流程比對盤面），靜態只用在「行為端測不到」的地方。
6. **抽取器不得假設程式只有一種寫法。** v6.132：守衛的 gate 抽取器只認
   `if (ab.name === 'X') {`，遇到**複合條件** `if (ab.name === 'A' || ab.name === 'B') {`
   整條被靜默跳過。⇒ 用**錨點往回配對**（找到 `ab.name === 'NAME'` 再往前找 `if (`、
   括號配對出條件與 body），並為每種寫法加正對照樣本。
7. **同一個 key 可能對應多筆，用累積別用覆蓋。** 同上役：一個特性可能被**多條** gate 涵蓋
   （「在戰鬥場上」一條、「對手已處於該狀態」另一條）；`map.set` 的覆蓋語意只留最後一條，
   對前面那條完全盲。改成 append。
8. ⚠⚠ **掃描器壞掉時，它不只給你假 PASS —— 還會讓你對「現況」做出錯誤結論。**
   v6.132 我因為抽取器漏看複合 gate，一度認定「這兩張卡完全沒有 gate、原註解是空頭支票」，
   並已經把這個錯誤結論寫進程式註解與 changelog 草稿，最後才發現 gate 一直都在。
   ⇒ **在用掃描結果下「某某東西不存在」的結論前，先用別的方法（直接 grep 卡名／讀原始碼）交叉驗證一次。**

---

## Rule 26: 官方規則的三條核心判準（v6.125–v6.128 查證，**不可憑直覺推翻**）

全部出自 `PTCG RULES/PTCG_RULES.md`，行號可直接查。

### 26a. 效果完全無法執行時：訓練家/特性「不能使用」，招式「可以用但效果不發動」

| 行 | 卡 | 裁定 |
|---|---|---|
| L805 | 電氣發生器（備戰無【雷】寶可夢）**物品** | 不可以 |
| L819 | 野餐籃（雙方都沒有傷害指示物）**物品** | 不可以 |
| L821 | 電氣發生器（牌庫 0 張） | 不可以 |
| L1957 | 三合一磁怪｜過度放電（棄牌區無基本能量）**特性** | 不可以 |
| L2321 | 危險光線（對手已灼傷＋混亂） | 不可以 |
| **L1578** | 鐵斑葉｜補全之網（棄牌區只有1張）**招式** | **可以** |

⚠ **兩個例外**：
- **多部效果卡**只要一部分能執行就可用（奇樹 L1401／阿楓 L833／夜間學院 L1712）。
- **但「先從已知區選擇 → 然後…」**前段失敗會封殺整張（米莫莎 L837）。
⇒ **gate 一律 per-card 寫在 `regG` / `getUsableAbilities`，禁寫成自動通則。**

⭐ **丟手牌是「代價」還是「效果」（站長 2026-12-28 定的標準，取代 v6.128「只剩代價就不能用」）**

站長逐字：「如果寫了【必須丟手牌才可使用】表示這是代價，不是卡片的效果，因此主要要看下面那一段文字，如高級球就是：從自己的牌庫選擇1張寶可夢卡...，因此牌庫(高級球的目標)沒牌時不能使用。另一方面 如果沐淨，它的效果就是從自己的手牌將最多2張寶可夢卡，因此丟寶可夢卡會改變現狀，就算牌庫沒牌也能使用」。

判斷步驟：
1. **先看丟牌寫在哪裡。**
   - 「必須將自己的N張手牌丟棄**才可使用**」「若將…丟棄，**則可使用1次**」「若將…丟棄，**則可**…抽」⇒ **代價**。代價不算現狀有變動。
   - 直接寫「將自己的手牌…丟棄，從牌庫…」⇒ **效果**的一部分。
2. **代價型：把代價那段拿掉，只看後面那段。** 後面那段的目標不存在（例如牌庫 0 張）⇒ 不能使用。
3. **效果型：有牌可以丟，現狀就會變動** ⇒ 牌庫 0 張也能使用；沒有牌可丟 ⇒ 不能使用。玩家自己吃虧不是不能用的理由。
4. **有同一張卡的官方判例，以判例為準**（琵魯）。

| 類型 | H・I・J 標的卡 | 牌庫 0 張 |
|---|---|---|
| 代價 | 高級球、秘密箱、卡娜莉、松葉的信心、艾莉絲的鬥志；特性 交易、閃焰魔法、月光循環、再構築、震顫翅；競技場 神秘花園、稜鏡塔 | 不可以（Q&A 直接回答：交易、神秘花園） |
| 效果 | 沐淨、丹瑜、青木的手法 | 可以，但要有牌可丟（Q&A 直接回答：沐淨） |
| 效果（放回） | 調換票（放回獎賞卡；站長 2026-12-28 判定）、莉莉艾的決意（放回手牌） | 可以，但要有獎賞卡／手牌可放回（Q&A 直接回答：莉莉艾的決意） |
| 判例優先 | 琵魯（丟手牌是抽卡前的選項） | 不可以（Q&A 直接回答） |
| 沒有丟牌 | 小霞的朝氣（找不到能量可附；「回合結束」不算變動）、納莉（一開始就是抽 4 張） | 不可以 |

⚠ 牌庫**有牌但沒有要找的卡**是另一回事：牌庫內容是非公開資訊 ⇒ 高級球可以用（Q&A）。
⇒ 判準唯一一份在 `src/lib/game/usable-gates.ts`；新卡照上面四步分類後加進表。查證來源見判定總表「牌庫 0 張」。

### 26b. 「可否選 0」的分界是**搜尋對象帶不帶條件**，不是「是不是從牌庫」

- **帶條件**的牌庫搜尋（找寶可夢卡／能量卡／特定名稱）→ 可宣告「找不到」而選 0（L832）
- **無條件「任意選擇」**（任何卡都行）→ 牌庫非空一定找得到 ⇒ **必須選 ≥1**
  （L1454 親送無人機／L1708 仙后／**L2333 君主蛇ex｜青草命令**／L1373 呆呆王ex）

⚠⚠ **卡面寫「若希望」不等於可以選 0** —— 君主蛇ex 卡面正是
「**若希望**，從自己的牌庫**任意選擇**最多3張卡」，官方仍裁定必須選 1 張以上。
「若希望」講的是「要不要發動整個效果」。

⚠ **v6.608 校正**：不可把「自己查看」誤當成「公開翻開」。台灣官方「寶可裝置3.0」Q&A（起始組合ex，https://asia.pokemon-card.com/tw/rules/search/?keyword=寶可裝置3.0）明確允許查看上方7張，即使有支援者也不選。
- 私下查看上／下方N張、從其中選擇符合條件的卡：可不選（霸者咆哮、女服務生採同型類推）。
- 無條件任選、從已丟棄／公開的卡選取，不能套用上述理由；保留原本必選下限及後續已選能量的附加目標要求。
- 這是校正舊摘要，不代表所有牌庫頂部效果都能跳過；逐張核對卡面、直接判例與是否公開。

### 26c. 已知區（棄牌區／自己手牌／自己場上）沒有 fail-to-find

雙方都能確認內容 ⇒ 不存在「找不到」。官方的「可以 1 張都不選」（L832）明文限定牌庫。
⇒ **gate 放行就必定有候選 ⇒ 「必選 ≥1」是正確的**（反證：L837 米莫莎、
L2073 釀光市「有2張可以只選1張」——只開放「少於上限」，從未開放 0）。

---

## Rule 27: 卡面是必要條件，但**實作端已有的承諾**是更硬的證據

判斷「這個 picker 該不該能選 0」時，除了讀卡面，**先 grep 實作端有沒有已經承諾過**：
- resolver 有 `if (iids.length === 0) { …有意義的分支… }`
- `params.titleOverride` 或 `addLog` 裡寫了「（可跳過）」「可不選」

**只要程式自己寫了，UI 就必須真的給【不選】鈕** —— 否則那個 0-branch 是永遠走不到的死碼，
而且代表兩邊對規則的理解已經分岔。這條判準完全不需要猜卡面，是最省力的 bug 來源。

⚠ v6.125 我曾以「卡面逐字沒有『若希望』」否決過這種案例，**判錯了**（雙卵細胞球｜細胞進化、
火箭隊的尼多娜｜惡之覺醒 —— 它們的 resolver／titleOverride／log 三處都已寫「（可跳過）」）。

**找 gate 洞的線索**：`+page.svelte` 的 `pendingStuckEmpty` 安全網（候選為空且 minCount>0 時
給「放棄（無符合卡）」按鈕）。**gate 都做對的話那顆按鈕永遠不該出現** —— 它會出現就是 gate 有洞。

---

## Rule 28: 多張卡共用同一個 resolver 時，**effectKey 粒度的白名單解不了衝突**

站內大量 resolver 是共用的中央管線，同一個 `effectKey` 底下卡面可能一張可選 0、一張必選：

| 共用 effectKey | 可選 0 | **必選** |
|---|---|---|
| `discard-to-hand` | 長毛狗｜氣味偵測「任意選擇」 | 奇跡耳麥／釣竿MAX／水蓮的照顧／能量回收 |
| `v158-energy-chain-start` | 艾姆利多／椰蛋樹ex／莫魯貝可 | **吉利蛋｜幸運貼附「選擇1張」** |
| `h-wave2-pickup-…-stage1` | 渦輪刀鋒／啪滋啪滋充電／能量寫生 | 花舞鳥｜能量支援「附於1隻」 |

整個 key 放進白名單 ＝ 讓必選的那張**跳過必付的代價**（公平性漏洞）。

⇒ **改用 `pendingSelection.params` 逐卡宣告**（如 v6.125 的 `allowSkipZero`），
由 withPending 的呼叫端決定 —— 那裡才知道現在是哪一張卡。
共用 factory 則加**必填**參數往下傳，強迫呼叫端回去讀卡面。

⚠ 換 `effectKey` 會讓舊白名單條目變成**死碼**，該卡的行為無聲改變
（長毛狗｜氣味偵測 v5.881 換 key 後就這樣失去了【不選】鈕，直到 v6.125 才發現）。
→ 守衛要有「白名單不得有零 producer 的死條目」這條。

---

## Rule 29: 動 VM 基礎設施前，必須確認「該旗標在**這個執行模式**下有效」

2026-08-22 事故：為了增加 cloudflared 連線數，我憑印象加了 `--ha-connections 8`，
**服務起不來、整站斷線數分鐘**。真相：`cloudflared tunnel run --token <T>`（遠端管理模式）
**不接受這個旗標**，連線數由 Cloudflare 端決定。失敗徵兆＝`journalctl` 印出 cloudflared 的
**help 文字**（不是錯誤訊息，很容易看漏）。

接著我又說「正確做法是同機再跑一個副本」——**查官方文件後發現也是錯的**：

> If your tunnel runs as a service, only one cloudflared instance is allowed per host.

且副本**不做流量分配**（送往「地理上最近的副本」），同機兩副本地理相同 ⇒ 無效。
副本是為了「一台掛了還有另一台」，**不是為了在同一台上增加頻寬**。

- ⚠ **同一個主題連錯兩次**。通則：**動任何 VM 設定／旗標前，先讀官方文件確認它在
  「當前執行模式」下有效**，禁憑印象。查證只要幾分鐘，事故要賠上站台斷線。
- ⚠ **要重啟才生效的操作只在離峰做**，並**先備份、先確認還原指令能用**。
- ⚠ `nginx -s reload` 是**零停機**；`systemctl restart cloudflared` **會斷線 2~5 秒**。
  兩者風險不同級，不可混為一談。
- ⚠ **同一天不要連續動兩次基礎設施** —— 出事時分不出是哪一個造成的。
- ⚠⚠ nginx 備份檔**絕不可放在 `/etc/nginx/sites-enabled/`** —— `include sites-enabled/*`
  會把備份一起載入 ⇒ 重複 server 區塊 ⇒ 啟動失敗。**放家目錄**。

---

## Rule 30: 絕不拿玩家的體驗當實驗

站長 2026-08-22 明確要求：

> 我不要為了做測試而讓玩家產生 lag…如果你覺得開了會變差就該關掉，不該測試，
> 這樣造成 lag 後就沒人要使用我的網站了

- ⚠ **禁止**「先開著看看會不會更糟」這種做法。有疑慮就**不要上線**，改用**儀器**求證
  （伺服器端計時 header、nginx `$request_time` log、離線量測），而不是拿線上玩家試。
- ⚠ 新功能／調參前一律先問「**玩家會不會有感**」；會有感又沒把握，就**不做**並說明原因
  （v6.217 大廳輪詢 2s→3s 就是照這條放棄的）。
- ⭐ 但這**不等於凡事都要拖**。站長同樣說過：

  > 如果是好的方向 而且沒有副作用的話 為什麼不能直接改

  正確平衡＝**有把握且零副作用的，立刻做；沒把握的，先花幾分鐘查證，
  而不是「等明天再說」**。

---

## Rule 31: 「新增了很多呼叫」不等於變慢：**先量呼叫次數，再下結論**

2026-08-22 我假設 v6.196~v6.202 新加的約 40 個特性消除閘拖垮伺服器。**實測否證**：
那些消費點都有「卡上得先有該特性名」的**早退**，全卡池掃描增量＝**0**
（加閘前後同為 0.286 次/action、總數同為 1712）；applyAction 阻塞 0.793 vs 0.798 ms。

- ⚠ **把「程式碼變多」當效能嫌犯前，先實際計數**。早退／短路會讓增量歸零。
- ⚠ 效能結論一律要有**量級檢核**：尖峰事件迴圈使用率僅 2.4%，要排出 2.5 秒需接近 100%
  ⇒ **差兩個數量級的假說直接淘汰**，不要硬湊。
- ⚠ **502 的分佈 ≠ 流量的分佈**（502 樣本偏錦標賽時段，但實際流量 94% 是休閒對戰）。
- ⚠ **null 結果要連同「測試當下的情境」一起記**：長輪詢「開關無差異」是在**沒有壅塞**時測的，
  **不可外推到壅塞情境**。
- ⭐ **「跨玩家同步」是關鍵訊號**：多人在同一個 2 分鐘窗同時變慢 ⇒ **共享路徑**，
  個人網路不可能同步。這一條推翻了先前「是玩家自己最後一哩」的結論。

---

## Rule 32: 子代理回報的數字也會說謊：**效能數字必須附量測腳本**

v6.218 實作者回報「每 token 掃 4,935 張卡、126~184ms」，我因此擔心事件迴圈被塞住。
獨立審查實測：出貨碼**已有記憶化**（索引全行程建一次 0.65ms），每 token 僅 **0.05~0.16ms**
—— **差三個數量級**。

- ⚠ **回報效能數字必須附上量測腳本與量測對象的 sha**，否則審查者一律自行實測。
- ⚠ 這與「我們被自己的測試騙過十幾次」是同一類問題：**數字也會說謊**，
  要問「這個數字是量哪一版、怎麼量的」。
- ⚠ 沙盒 CPU 比正式 VM 慢（實測約 10 倍，且 VM 是 **ARM A1.Flex 4 OCPU**）
  ⇒ 沙盒數字要換算後才能拿來推論線上行為。
---

## Rule 33: 否定型驗證必須配「真的觸發得了」的正對照

2026-08-23 把 nginx 計時 log 改成「只記錄超過 1 秒的請求」後，要證明它仍抓得到慢請求。
**正對照連續失敗兩次**：用 `curl --limit-rate` 拉 7.9KB 與 217KB 的檔案都**測不出慢請求**
—— 檔案太小，kernel 的 socket 送出緩衝區一口氣就收下，**nginx 根本沒有等待**，
對它而言那不是慢請求。改用 **5MB 的音樂檔**才逼出真正的 `$request_time 2.593` 並被記錄。

- ⚠ **「過濾後沒東西」與「過濾器壞掉」長得一模一樣。** 沒有能真的觸發的正對照，
  就不可以宣稱「過濾正確」。
- ⚠ 設計正對照時要問：**我這個手段真的會讓被測系統進入那個狀態嗎？**
  （測「送出去很慢」⇒ 資料量必須大到塞不進緩衝區；測「算很久」⇒ 要真的有運算。）
- ⚠ 另一個同型陷阱：`nginx -s reload` 後**舊 worker 會用舊設定把在途請求做完**
  ⇒ log 裡會殘留一批 reload 當秒的紀錄。**那不是過濾失效**，判讀時只看 reload 之後新發的請求。

---

## Rule 34: 改線上設定前，先在「碰不到玩家的地方」用真環境驗過

2026-08-23 要為 HTML 補 `Cache-Control`。做法不是直接改正式設定，而是：
在同一台 nginx 上另開一份 **`listen 127.0.0.1:8081;`** 的測試 server block
（**非 `default_server`、防火牆沒開該埠 ⇒ 接不到任何玩家流量**），
`nginx -t && nginx -s reload` 後對 **8081 與 80 逐路徑對照**，確認每一條都符合預期才改正式那份。

- ⭐ 這比在沙盒模擬更可靠（真實 nginx 版本、真實檔案、真實 location 結構），
  且比「改了再看」安全。**往後改 nginx／伺服器設定一律照這個流程。**
- ⭐ 這一輪靠它證實了關鍵的一點：**map 回傳空字串時 nginx 不會加上空標頭**
  ⇒ `/api/*` 與卡牌 JSON 行為零改變。**這種「不會有副作用」的宣稱一定要實測，不能推論。**
- ⚠ 驗收必須**從外部驗**（經過 CDN），不能只在機器內部 curl。
  例：在 VM 上 `curl /cdn-cgi/trace` 必然回 `colo=SIN`（機器就在新加坡），**看不出台灣玩家的情況**。

---

## Rule 35: 給站長的指令要「可貼、單行、可還原」

站長用遠端控制操作 VM，**貼多行指令時換行會被吃掉、兩行黏在一起**，
也**無法把終端機輸出複製出來**。踩過的坑與對策：

- ⚠ **一次給一行**。需要多步就分次給，每步附「預期輸出」讓他能自行判斷成敗。
- ⚠ 長輸出改成「**寫進 `/opt/ptcg/web/<亂數>.txt`，由我從網站抓**」，看完立刻請他刪除。
  （報告內只放時間數字與路徑，不含帳號密碼。）
- ⚠ **cmd 的 .bat 檔必須是 CRLF 行尾**。用 LF 寫出來的 .bat，cmd 會把行拆錯，
  症狀是莫名其妙的「`'XXX' 不是內部或外部命令`」——`file xxx.bat` 可以確認。
- ⚠ `sed` 用複雜樣式容易被貼歪而靜默不匹配 ⇒ **改用行號定位**，且**先印出結果給站長確認**再套用。
  套用前一定要有備份與**已驗證可用**的還原指令。
- ⚠ nginx 備份**絕不可放 `/etc/nginx/sites-enabled/`**（會被 `include` 載入 ⇒ 重複 server 區塊 ⇒ 啟動失敗）。

---

## Rule 36: 「減少位元組」不等於「減少延遲」：先確認你要省的那一段真的佔時間

2026-08-24 實測翻案：v6.220 把對戰紀錄改成增量傳輸、傳輸量減半，
**但在延遲上完全量不出效果**。同一時間窗內比版本（自動排除塞車日干擾）：

| | n | net_p50 | **dl_p50** |
|---|---|---|---|
| v6.220+（有增量化） | 34 | 151.5ms | **1ms** |
| v6.219-（沒有） | 56 | 138.0ms | **1ms** |

真因：**下載時間本來就只有 1 毫秒**，砍一半＝省 0.5ms，玩家零感受。

- ⚠ 我當初推薦它時說「每省一趟往返就是省 149ms」——
  **那句話對「減少請求次數」成立，對「減少單次的位元組」不成立。**
  `net`(TTFB) 由**物理距離**決定，`dl` 才受**位元組**影響，而 `dl` 早就趨近 0。
- ⚠ **提出優化前，先把總時間拆成分段，確認你要動的那一段真的佔比重。**
  拆完常會發現「看起來很值得做的事」其實省不到東西。
- ⚠ 同理：提議壓縮／快取優化前，**先量「玩家實際收到什麼」**——
  CDN 可能早就做完了（實測 Cloudflare 已給玩家 Brotli，origin 開 gzip 對玩家零幫助）。
- ⭐ 位元組減量仍有價值，但價值在「降低共享路徑壅塞（影響尾巴）」，**不是直接的延遲**。說明時要講對。

---

## Rule 37: 修「逾時」前，先看實測的**成功案例**花了多久

2026-08-24 為 `/api/decode-tw-deck`（抓寶可夢官網）加逾時。
線上實測那筆是 **11.974 秒，而且最後成功回 200**。
⇒ 若照直覺設 10 秒，**會把原本能成功的匯入變成失敗** —— 那是把體驗改差，違反 Rule 30。
最後取 **20 秒**（仍低於 nginx `proxy_read_timeout`），前端取 25 秒（**比後端長**，
讓後端的友善訊息先到；反過來會讓玩家看到錯誤的錯誤訊息）。

- ⚠ **逾時值必須大於「實測過的最慢成功案例」**，不能憑直覺取整數。
- ⚠ 逾時後要 `clearTimeout`；`AbortError` 的原始訊息對玩家沒有意義，**必須特判成人話**。
- ⚠ 另一個同型教訓：**「node 內耗時久」≠「事件迴圈被佔住」**。
  這一筆 12 秒全在 node 裡，但讀碼後確認是 `await fetch(外部網站)` ＝ I/O，**不阻塞其他玩家**。
  **發警報之前先讀那段程式碼**，別只看計時數字。

---

## Rule 38: **同一個判準只能有一份** —— 有第二份複本，針對它的守衛就必然是安慰劑

2026-09-08（v6.331）對抗性審查實證。中央 `modalChoiceEnabledOptions()` 負責「哪些選項玩家按得下去」，
但 `modalChoicePayloadValid()` 沒有呼叫它，而是就地 `all.filter(o => o.disabled !== true)` **再寫一次**。
⇒ **把中央那份的 disabled 過濾整段拿掉，50 條守衛裡當時的 43 條全部照樣綠。**
後果是真的：候選數會把 disabled 算成候選 ⇒「全部選項都 disabled」時不會長出逃生鈕＝畫面鎖死。

- ⭐⭐⭐ **突變存活時，第一個要查的不是「測資夠不夠」，是「這個判準是不是有兩份」。**
  突變只改得到其中一份，另一份會把行為撐住 ⇒ 守衛看起來很認真，其實測不到。
- ⭐ 這與 Rule 25（掃描器自身要先驗）互補：Rule 25 管「掃描器對不對」，
  Rule 38 管「**產品端的判準有沒有被複製**」。
- ⭐ 反安慰劑自檢也適用：自檢若只是把判準再抄一次餵樣本，它在任何版本都恆綠
  ⇒ **自檢必須呼叫與正式斷言同一個函式**。
- ⚠ 收斂中央 helper 時，**要順手 grep 有沒有呼叫端仍保留等價的 inline 版本**；
  留著就是「中央述詞寫好了但沒人用」的另一種形狀。

---

## Rule 39: 「零回歸」斷言必須餵一個**會讓兩條路徑分歧**的輸入

同一輪抓到的第二個安慰劑。為了守「非 modal-choice 仍讀呼叫端傳進來的 `candidateCount`」，
守衛寫了 `selectionHasNoExit({type:'bench-choose', minCount:1}, 0) === true`。
但 `candidateCount = 0` 時，「讀它」與「一律改讀 `params.options` 重算」**答案相同**
⇒ 把那個三元式整個拿掉照樣全綠。

- ⭐⭐ **要證明「某個參數還在被讀」，就必須餵一個「讀它 vs 不讀它會給出不同答案」的值**
  （這裡是 `candidateCount = 3` ⇒ 有出口／沒出口）。
- ⚠ `0` / `[]` / `undefined` / 空集合是**最容易讓兩條路徑碰巧一致**的輸入
  —— 它們同時也是 Rule 25.4「空集合空真」與安慰劑第 4 種的病根。
- ⭐ 寫任何「本版沒有動到 X」的零回歸斷言時，先自問一句：
  **「把 X 那段刪掉，這一條會不會照樣綠？」** 不確定就當場做那個突變。

---

## Rule 40: 既有守衛因為本版的合法改動而翻紅時，**改判準到「意圖級」，不是放寬**

v6.331 一次遇到三種，處理方式都不一樣，但判準只有一句：
**「它原本要守的那個意圖，本版有沒有破壞掉？」**

1. **釘死字面量** —— `test-v6175` 把 AI 無進展保險絲的 payload 釘成字面量 `[]`。
   本版改走中央 helper 就紅。
   ✅ 改成「`[]` **或** `aiStuckSelectionPayload(...)`」二選一（**不可放寬成「任意運算式」**，
   那樣寫成 `undefined` 也會綠），並補一條反安慰劑：payload 換成 `undefined` 必須紅。
2. **整檔逐字 pin** —— `test-v6265` F4 把 `engine.ts` 逐字釘在某版 blob。
   ✅ 照該檔既有慣例（v6.267/v6.270/v6.280/v6.310），本版的合法新增用
   `// >>> vNNNN-xxx` / `// <<< vNNNN-xxx` 哨兵框起來，剝除器把它剝掉之後仍必須逐字等於 BASE blob；
   ⭐ 並且**斷言「剝除後真的有變」**（`ok(s2 !== s1, '哨兵不在了（剝除器過期）')`）——
   沒有這一條，日後哨兵被刪掉，剝除器會靜默變成 no-op。
   ⚠ **凡是要動 `engine.ts` 的版本，都要記得補這組哨兵**，否則在有完整歷史的環境一定紅。
3. **上一版的修正被新的閘擋在前面** —— `test-v6330` C3 斷言「送做不到的層數之後不可以是
   『pending 關掉且沒退化』」，但 v6.331 的中央閘會先把它退回。
   ✅ 改成**兩層各自驗**：走 `applyAction` 驗新的第一層（閘），**直呼 resolver** 驗第二層（夾制）。
   ⚠ 只改成驗第一層＝**把上一版的修正守空了**（實測：拿掉 v6.330 的夾制，只驗第一層的寫法不會紅）。

⭐ **通則：新增的防護層會把舊守衛的觀測點蓋住。加防護層時，要主動去看
「哪幾支舊守衛的斷言路徑被我擋掉了」，並把那些斷言改成直呼被守的那一層。**

---

## Rule 41: HEAD-FAIL 證明不可以整支 throw —— 缺席的東西要用哨兵包起來

新的中央述詞在 BASE 上根本不存在，守衛直接呼叫會 `TypeError`
⇒ 在 BASE 上**第一條就爆掉**，後面 40 條（含真正的行為端證明）永遠跑不到。
那種「紅」只證明了「第一條會爆」，證明不了「每一條都在做事」。

- ⭐ 修法：`const F = (n) => (typeof M?.[n] === 'function' ? M[n] : () => MISSING);`
  用一個絕不等於 `true` / `false` 的哨兵當回傳，讓**每一條各自誠實翻紅**。
- ⭐ 修完之後才看得出真正的守備面（本輪：BASE 上 31 條紅，其中 B1「pending 留在原地」
  與 C1「全站掃描」是核心；B2「盤面沒動」在 BASE 也綠 ⇒ 那一條只有配 B1 才有意義）。
- ⚠ 同理：HEAD-FAIL 要**逐條列出紅了哪幾條**，只講「BASE 上是紅的」是沒有資訊量的自報。

---

## Rule 42: 一律執行到「跑完」才停 —— 不要中途停下來等站長確認

**站長 2026-09-11 明確指示**：
> 「你以後都要執行到跑完以後，再停下來等我確認就好，因為我們有測試網站，我可以直接在網站確認，
> 你沒有必要中途停下來等我」

「跑完」＝這個專案的**一整版完整流程**：
改碼（中央收斂）→ HEAD-FAIL 守衛進 `package.json` test chain → 免疫測試網＋相關既有守衛 →
`tsc`（基準 54 errors、TS2304 = 0）→ **LF 驗證樹跑完整 `npm test`**（本機 CRLF 會假紅，不可當判準）→
派 **Opus 5** 對抗性審查並自己複驗它的指控 → bump 四配套＋changelog → commit → **push** →
等 Deploy 兩個 job 都 `success` → 回報並告訴他要跑哪幾支 `.bat`。

⇒ **做完最後一步才停。**

⚠ 只有「再做下去就會做錯」才中途停：
1. 需要他裁定**卡面／規則的歧義**（Rule 26 的延伸：歧義問 Wilson，禁自查外文、禁幻覺）
2. 需要他裁定**產品方向**（要不要做、做到什麼程度、要不要開放給玩家）
3. 會動到**正式站或玩家**的不可逆操作（三支 `.bat` 一律他自己跑，絕不代跑 —— Rule 30）
4. 我**重現不出**他回報的 bug（誠實說重現不出來並問實際情境，絕不為了交差發明一個根因）

⚠ 下面這兩個**不是**停下來的理由：
- 「這個工程比預期大，要不要繼續？」—— 他已經說了要跑完。
- 「我想先讓他看一下 UI／中間結果」—— **測試站就是給他看的**，他自己驗比我描述快得多也準得多。


---

## Rule 43: 「要跑哪幾支 .bat」必須從 bat 的**實際內容**推導，而且要**實測正式站**才算部署完成

**2026-09-15 的事故**：我在 v6.385 與 v6.386 的內部紀錄都寫了
「跑 `update-tournament.bat`（引擎）＋ `update-admin-full.bat`（**前端與首頁 changelog**），
**不必**跑 `redeploy-oracle.bat`」。
⇒ 結果 **v6.384／v6.385／v6.386 三版的玩家端前端一版都沒上線**，正式站停在 v6.382，
而站長以為早就部署好了。休閒對戰的玩家整整三版都沒吃到引擎修正。

根因：我把 `update-admin-full.bat` 當成「前端」。實際讀過三支之後：

| bat | 真正做的事 | 部署到哪 |
|---|---|---|
| `redeploy-oracle.bat` | ssh 進 VM 跑 `~/redeploy-oracle.sh`：`git` 同步 → `npm run build` → `rsync` 到 `/opt/ptcg/web/` | **玩家端前端**（SvelteKit 站台、首頁 changelog、前端引擎） |
| `update-tournament.bat` | 在**本機** `git fetch` + `git reset --hard origin/main` → `node scripts/build-server-engine.mjs` → scp `server-engine.cjs`／`tournament-pool.json`／`server_admin_patch.js`／`admin.html` | **錦標賽伺服器權威引擎** ＋ 伺服器補丁 ＋ admin 後台 |
| `update-admin-full.bat` | 只 scp `admin.html` ＋ `server_admin_patch.js` ＋ icons | **admin 後台**（是 `update-tournament.bat` 的子集，**完全不碰玩家前端**） |

⭐⭐⭐ **關鍵事實：休閒對戰跑的是「玩家瀏覽器裡的前端引擎」，只有錦標賽才是伺服器權威。**
⇒ 只要動了 `src/lib/game/**`（引擎、卡片效果），
**`redeploy-oracle.bat` 與 `update-tournament.bat` 兩支都必跑**，缺一就是只有一半的玩家吃到修正。
順序：先 `update-tournament.bat`（server）再 `redeploy-oracle.bat`（client）。

- ⭐ 改了 `src/lib/game/**`／`src/routes/**`／`src/lib/*.ts`／`static/*` ⇒ 必跑 `redeploy-oracle.bat`
- ⭐ 改了 `src/lib/game/**`（server-engine 要重建）或 `oracle-admin/server_admin_patch.js`／`admin.html`
  ⇒ 必跑 `update-tournament.bat`
- ⭐ 只改 `admin.html`／`server_admin_patch.js` ⇒ `update-admin-full.bat` 就夠

⚠⚠ **寫部署段之前，一律重新 `cat` 那三支 bat 的內容，禁憑印象、禁抄上一版的部署段。**
上一版的部署段可能就是錯的（這次就是 v6.385 抄錯、v6.386 再抄一次）。

⭐⭐ **驗收判準：bat 沒報錯 ≠ 部署成功。** 必須實測正式站：

```
curl -s https://www.ptcg-tw-sim.com/changelog.html | head -c 400      # 第一則的版本號
curl -s https://www.ptcg-tw-sim.com/_app/version.json                  # 時間戳有沒有變
```

對照測試站 `https://suenz001.github.io/ptcg-tw-sim/changelog.html` 的第一則。
**兩邊版本號不一樣，就是還沒部署完**，不管 bat 印了什麼。

---

## Rule 44: build 會寫回「被 git 追蹤的檔案」時，部署腳本一律不可以用 `git pull`

**2026-09-15 的事故**：站長跑 `redeploy-oracle.bat`，VM 上

```
error: Your local changes to the following files would be overwritten by merge:
        src/lib/home-video.json
        static/home-video.json
Aborting
```

根因：`scripts/fetch-latest-video.mjs`（v6.166 首頁「最新影片」）在 **build 時**抓 YouTube RSS，
把結果寫進 `src/lib/home-video.json` 與 `static/home-video.json` —— **這兩個檔是 git 追蹤的**。
⇒ VM 上每 build 一次工作樹就髒一次，下一次 `git pull` **必然**衝突。
之前沒爆只是因為抓到的值碰巧沒變；站長 9/14 上傳新影片之後值變了，當場炸。

- ⭐ 修法（已套用在 VM 的 `~/redeploy-oracle.sh` 第 5 行）：
  `git pull` → `git fetch origin && git reset --hard origin/main`
  這正是 `update-tournament.bat` 本來就在用的寫法 ⇒ 三支部署腳本同一個判準（Rule 38）。
- ⭐ 通則：**部署腳本同步 repo 一律用 `fetch` + `reset --hard`，不要用 `pull`。**
  部署目錄是拋棄式的建置產物，本機改動沒有一個是該保留的。
- ⚠ 排查時先分辨「真的有人改過」還是「只是行尾差異」：
  `git diff --ignore-cr-at-eol --numstat` —— 檔案從清單裡消失＝純 CRLF/LF 差異，安全可丟。
- ⚠ VM 的 `~/redeploy-oracle.sh` **不在 repo 裡**，改它要請站長在 VM 上執行，
  且必須「備份 ＋ 行號與內容雙重錨定」：
  `cp ~/x.sh ~/x.sh.bak && sed -i '5s|^git pull$|...|' ~/x.sh && cat -n ~/x.sh`

---

## Rule 45: 守衛的 `BASE_SHA` 必須是**留在 `main` 上的那一顆**，不可以是 amend／rebase 前的中途 sha

**2026-09-15，Fable 5 複審 v6.386 抓到**：`scripts/test-v6386-tool-holder-on-ko.mjs` 的
`BASE_SHA` 填了 `82f40f57`（v6.385 **amend 前**的中途 commit）。

```
git branch -a --contains 82f40f57   →（空，不在任何分支）
git branch -a --contains e0f26950   → main / origin/main
```

懸空 commit 不被任何 ref 保護 ⇒ 本機 `git gc` 之後就消失 ⇒ `hasBaseCommit()` 轉成
`SHALLOW-SKIP` ⇒ **整個【F】HEAD-FAIL 靜默失效，而守衛看起來還是 46/0 全綠**。
這是 Rule 40「過期的版本 pin」的變體：守衛沒有變紅，它只是**停止守備**。

- ⭐ 每次寫或 bump `BASE_SHA`／`PREV_SHA` 時，必須驗：
  `git branch -a --contains <sha>` **一定要印得出 `main`**。
- ⭐ 在該常數上方寫死這條規範與驗法，讓下一版的人看得到。
- ⚠ 特別容易踩到的情境：本版 push 過一次、發現問題後 `commit --amend` 再 force push ——
  這時**新的 sha 才在 main 上**，而我手上記著的往往是 amend 前那顆。
- ⚠ 這也提醒：**「守衛全綠」不等於「守衛有在守」。** 會 skip 的區段（淺複製、缺歷史、
  缺檔案）必須在輸出裡明確印出 SKIP，而且每一版都要確認它**沒有**在本機 skip。

---

## Rule 46: 守衛的 `ROOT` 一律用 `fileURLToPath`，**禁止** `new URL(import.meta.url).pathname.slice(1)`

**2026-09-15，v6.388 的 CI 整支 build job 連紅兩版（約 2.5 小時）沒被發現**：
`scripts/test-v6388-mf-wave1.mjs` 的 ROOT 寫成

```js
const ROOT = join(dirname(new URL(import.meta.url).pathname.slice(1)), '..');   // ⛔
```

`.slice(1)` 是為了砍掉 Windows 的 `/E:/x/...` 開頭那個斜線 —— 但在 Linux 上
`pathname` 是 `/home/runner/...`，砍掉就變成**相對路徑**：

```
Error: ENOENT: no such file or directory, open
  'home/runner/work/ptcg-tw-sim/ptcg-tw-sim/static/cards/index.json'
                                                    ↑ 開頭少一個 '/'
```

### 為什麼特別致命

- ⚠⚠ **本機（Windows）永遠是綠的** —— 全套 722 支測試在本機全過，但 CI 一定紅。
- ⚠⚠ build job 紅 ⇒ **deploy job 被 skip** ⇒ **測試站（GitHub Pages）整版沒有更新**。
  這與 Rule 43「bat 沒報錯 ≠ 部署成功」是同一個家族：**沒有人報錯，但東西就是沒上線**。
- ⚠ 全 repo 有 568 支守衛用 `fileURLToPath(new URL('..', import.meta.url))`、
  44 支用 `join(dirname(fileURLToPath(import.meta.url)), '..')`，只有我新寫的那一支是異類
  ⇒ **抄現成的寫法就不會踩到；自己「優化」路徑處理才會**。

### 規範

- ⭐ ROOT 一律寫成 `const ROOT = fileURLToPath(new URL('..', import.meta.url));`
- ⛔ 禁止對 `URL.pathname` 做任何 `slice`／`substring`／手工砍斜線當檔案路徑用。
- ⭐ 防回歸守衛：`scripts/test-v6371-guard-hygiene.mjs` 的【F】節 ——
  把每支守衛的 ROOT 定義行**真的求值一次**（餵 POSIX 形狀的 `file://` URL、
  用 `path.posix` 的 join/dirname/isAbsolute），斷言算出來是絕對路徑。
  ⚠ 求值環境必須是**模擬的 POSIX**：在 Windows 上 `fileURLToPath('file:///home/x')`
  會 throw `ERR_INVALID_FILE_URL_PATH`（它要求 drive letter 或 UNC），
  直接餵 node 內建的那一支 ⇒ 每一行都算不出來 ⇒ 整節變成恆綠的安慰劑。

### 更上位的教訓：**push 完一定要回頭看 CI 的 `conclusion`**

v6.388 push 完我沒有查 GitHub Actions，直接去做下一件事。
`ptcg-vm-infra` skill 早就寫了「驗綠燈只看 GitHub API 的 `conclusion`（build 與 deploy 兩個 job）」，
但我沒做。查法（token 從 `git config --get remote.origin.url` 取，**不要印出來**）：

```
GET https://api.github.com/repos/suenz001/ptcg-tw-sim/actions/runs?per_page=4
→ 每一列都要是 completed / success，兩個 workflow（Deploy to GitHub Pages、Iron Rules Audit）都要看
```

⚠ **CI 紅 ⇒ 測試站沒更新 ⇒ 在測試站上做的任何「驗收」都是在驗舊版。**
所以順序是：push → **先確認 CI 兩個 workflow 都 success** → 才去跑免疫測試網。

### ⚠ 附帶的一條：**寫進文件的每一個數字都要現查，不可以憑記憶**

這一條 Rule 的初稿我自己寫了「紅了**三天**」，Fable 5 複審時用 GitHub API 實查打臉：

```
754f17ab Deploy | success | 2026-09-15T08:41Z
821fb5ca Deploy | failure | 2026-09-15T07:41Z
d1098d1c Deploy | failure | 2026-09-15T06:09Z
af368113 Deploy | success | 2026-09-15T04:05Z
```

實際是**兩版、約 2.5 小時**。「三天」是把另一件事（Rule 43：v6.384~386 三版的玩家前端沒上線、
正式站首頁第一則卡在 v6.382）的記憶帶過來的 ——
⚠ **而那件事現查也不是三天**：`git log --date=iso-strict` 顯示 v6.382 是 2026-09-14T14:40、
補部署完成在 2026-09-15 上午，是**三版、不到一天**。
（這個錯誤數字先寫進 v6.387 的 changelog，再被我抄進這條 Rule 的初稿 —— 錯誤數字會自己繁殖。）而同一版的 R2 正好就在修「不實 JSDoc」——
**我一邊修別人的不實陳述，一邊寫下新的不實陳述。**

⇒ 文件裡的時間、次數、版本號、張數，一律**現查再寫**；查法要一併寫進文件，讓下一個人能複驗。

---

## Rule 47: Svelte 的**註解裡**絕對不可以出現區塊開頭標記的字面（大括號＋井號＋`if`／`each`／`await`）

**2026-09-15，v6.389 連踩兩次**：`src/routes/game/+page.svelte` 的註解裡寫了

```
下面這整段 {#each} 一個字都沒有動。
```

`scripts/test-v6107-casual-idle-forfeit.mjs` 用 regex 數區塊深度來找「手機／桌機版面分支」的邊界：

```js
depth += (l.match(/\{#if|\{#each|\{#await/g) || []).length;
depth -= (l.match(/\{\/if\}|\{\/each\}|\{\/await\}/g) || []).length;
if (depth <= 0) end = i;
```

註解裡的開頭標記**沒有對應的結束標記** ⇒ `depth` 永遠不歸零 ⇒ `end` 算到檔尾
⇒ 守衛誤判「banner 在版面分支內 ⇒ 手機版看不到」。

⚠⚠ **第二次踩**：我寫修正時，把警語寫成「註解裡不可以寫 `{#each` 或 `{#if` 的字面」——
那句警語**自己就是兩個字面**，depth 又 +2。
⇒ 講這件事的時候要用文字描述（「大括號＋井號＋each」），不要寫出字面。

### 規範

- ⛔ Svelte 檔（`.svelte`）的 **HTML 註解、JS 註解、CSS 註解**裡，一律不得出現
  `{#if` / `{#each` / `{#await` 的字面。要提到它們就用文字描述。
- ⚠ 同理，`{/if}` / `{/each}` 的字面也不要單獨寫在註解裡（會讓 depth 少算）。
- ⭐ 改完 `.svelte` 之後，用 test-v6107 的同一套演算法自檢一次：
  版面分支的 `end` 必須找得到、而且在 `opp-inactive-banner` 之前。
  （`__m6a/v389_step6.mjs` 末尾就是這段自檢，可以照抄。）
- ⚠ 這一類「用 regex 數 depth」的守衛不只 test-v6107 一支，改 `.svelte` 時一律跑全套。

## Rule 48（v6.390）：`.svelte` 的**註解裡**不可以寫出樣式／腳本標籤的開頭字面

v6.390 在 `src/routes/game/+page.svelte` 的 CSS 註解裡寫了一次樣式標籤的開頭字面，
**7 支守衛同時翻紅**（test-v6199／v6284／v6297／v6298／v6299／v6303／v6370），
而且訊息全部是「抽不到 CSS 規則」—— 看起來像 CSS 壞了，其實一行 CSS 都沒問題。

**真因**：那些守衛取樣式區塊用的是 `src.slice(src.lastIndexOf(開頭字面))` —— **lastIndexOf**。
註解裡那個字面排在真標籤**後面** ⇒ 被當成區塊起點 ⇒ 它前面的 `.tourn-tabs`／`.lobby-tabs`／
`.warn-x`／`.tourn-lb-grid` 全部抽不到。

⚠ 這是 **Rule 47 的親戚**（Svelte 註解裡不可寫區塊開頭標記字面）：**註解不是安全區**，
  這個 repo 有大量守衛是用字串位置定位的。要在註解裡提到樣式區塊，就寫「樣式區塊」四個字。
⚠ 同理適用 `</` + `style`、`<` + `script`、`</` + `script`。
⚠ 守衛：`scripts/test-v6390-scroll-list.mjs` 的【G】段（G1 ＋ G1b 正對照）。
⚠ **v6.392 已收斂**（站長裁示）：判準現在只有一份 —— `scripts/lib/svelte-style-block.mjs`。
  現查當時全 repo 有 **21 個檔案／29 個呼叫點**各自寫 `lastIndexOf(開頭字面)`，
  全部改走 `styleTagIndex` / `styleEndIndex` / `styleBlockOf` / `cssOf` / `markupBeforeStyle`。
  中央 helper 是 **fail-closed** 的：找不到、切歪（區塊內出現第二個結束標籤）、
  或開頭標籤落在註解裡（就是本條 Rule），一律 throw，不回傳可疑值。
⚠ 守衛：`scripts/test-v6392-style-block-central.mjs`（A1 禁自寫、B6/B7 是 fail-closed 的正對照），
  突變測試 `scripts/mutcheck-v6392-style-block.mjs`。

## Rule 49（v6.391）：把多條規則收斂成一條群組規則時，**新加的每一個屬性**都要回頭對既有覆寫點名

v6.390 把 7 個可捲清單併成一條群組規則，順手把 `.zoom-scroll` 的觸控四件套也給了它們 ——
其中 `min-height:0` 是**這 7 個 class 原本都沒有**的新屬性。
兩條「刻意保留為不捲」的覆寫只蓋了 `max-height` 與 `overflow`，沒蓋 `min-height`
⇒ 它們的 computed `min-height` 留在群組規則的 `0`。

`.retreat-grid` 在手機直式是 `.selection-modal`（`display:flex; flex-direction:column`）的**直接子元素**。
flex item 的 `min-height:auto` ＝ min-content ⇒ 原本不會被 flex 壓縮，內容撐高由外層 modal 去捲
（v5.299 ＋ v6.122 的設計）。改成 `0` 之後它會被壓縮，而 `overflow-y` 又是 `visible`
⇒ 內容溢出、蓋到 sticky 的 `.sel-footer` ＝ **v5.299 當初修掉的那個玩家回報會回來**。

⚠ 收斂的風險不在「值算錯」，而在「**多給了一個屬性**」。每次群組化都要跑這張檢查表：
  群組規則裡的**每一個宣告** × 既有的**每一條覆寫** ⇒ 那條覆寫有沒有蓋到這個宣告？
  沒蓋到的話，那個元素就會拿到群組規則的值 —— 而它原本是沒有這個屬性的。
⚠ 守衛必須**逐屬性**算 computed，不能只算「主角那一個」（v6.390 的守衛只算了 max-height／overflow-y，
  所以 11 個情境全綠，min-height 的回歸一條都沒守到）。
⚠ 本版的做法：`scripts/test-v6390-scroll-list.mjs` 的 B12c／B13c 各釘住一條覆寫的 `min-height`，
  並由 `scripts/mutcheck-v6390-scroll-list.mjs` 的 M11／M12 證明它們真的會紅。

## Rule 50（v6.395）：只要玩家端有改動，就**一定**要 bump 版本號

站長 2026-09-16 逐字裁示：
> 你要更新版本號，我才知道你有更新內容阿，首頁的 changelog 可以不用說明，但版本號要變更阿

⚠⚠ **「行為零變化」不是不 bump 的理由。**
v6.393（印刷閘重構）與 v6.394（tsc 型別清理 55 → 0）兩版都動了 `src/`，
我判斷「玩家看不出差別」所以刻意不 bump。站長跑完兩支 bat 之後看到首頁還是 v6.391，
第一個念頭是「是不是沒更新成功」——他驗收部署的方式**就是看首頁版本號**。

### 判準
只要 `src/` 或 `static/` 有任何改動會進到玩家端 bundle，就必須 bump。
不論那個改動是重構、型別註記、非空斷言、註解，還是純資料。

### 為什麼
① 站長靠首頁版本號判斷「有沒有更新成功」。不 bump 的版次對他而言＝看不出來。
② `oracle-admin/verify-deploy.bat` 的判準是「線上版本號 ＝ 本機版本號」——
   不 bump 等於那一版**沒有任何可驗收的指標**，只能靠 curl 線上 bundle 抓字串比對，
   那不是站長該做的事。
③ 「守衛沒紅」不等於「流程沒問題」：`test-v6387` 的 A4 只要求三者**一致**，
   三者一起不動它照樣綠 —— 那是守衛角度的正確，不是站長角度的正確。

### bump 的四件事
1. `src/lib/version.ts`
2. `oracle-admin/admin.html` 的 `SITE_VERSION_HINT`
3. `static/changelog.html` **第一則**的 `<span class="ver-badge">vX.XXX</span>`
4. changelog 三步搬運（`changelog.html` ／ `changelog-bodies.html` ／ `changelog-archive.html`）
   ⚠ 上一版**已經上正式站**時必須**新增一則**；
     只有「上一版尚未上正式站」才可以走 `test-v6264` F0b 的「改寫不搬運」
     （先例：v6.314／v6.315／v6.317／v6.390／v6.391）。

⚠ changelog 那一則若對玩家沒有實質意義，就誠實寫短的
（例：「**內部品質工程**（無玩法變化）」）——**不可以因為寫不出賣點就不 bump**。

## Rule 51（v6.397）：跑全套測試之前，先把這一版的新檔 `git add` 進 index

站內有數支守衛掃的是「**git 追蹤集**」而不是工作目錄：
  ・`test-v6377` 行尾中性錨點掃描（`scripts/` 下**有追蹤**的 .mjs）
  ・`test-v6380` script imports 宣告
  ・`test-v6130` static/music

新增的守衛檔在 commit 之前是 untracked ⇒ 這些掃描**掃不到它**
⇒ 本機全套全綠，CI（checkout 之後每個檔都是追蹤檔）卻紅。

v6.396 就是這樣踩的：本機 729 支全綠、push 之後 CI 紅在
`scripts/test-v6396-validiids-and-actoridx.mjs:140  t.indexOf("\n}")`
（多行錨點沒有先 normEol —— 工作樹是 CRLF、blob 是 LF）。

### 紀律
**跑全套之前先 `git add` 新檔**（不必 commit，`git add` 就足以讓 `git ls-files` 看到）。

⚠⚠ **一定要明列檔名，絕對不可以用 `git add -A` 或 `git add .`**。
  這個 repo 的工作樹裡長期躺著幾百個未追蹤的雜物（`scripts/tmp*.mjs` 暫存檔、
  `*.backup`、影片與音樂素材、logo 草稿、tournament-dumps…）。
  v6.397 我用了 `git add -A -- scripts/ src/ static/`，一口氣把 **68 個檔**（含一個 5.7MB 的 mp3
  與 `ai.ts.backup`）加進 index —— 幸好 commit 前檢查了 `git diff --cached --stat` 才發現。
  ⇒ 加完**一律**用 `git diff --cached --stat` 逐行看過再 commit。

### 「本機綠、CI 紅」目前已知的三種型態
1. **正對照靠未追蹤的廢棄檔撐著**（v6.392 ⇒ v6.393a 修）——
   判準去讀實體檔案，而唯一命中的那個檔只存在於站長的工作樹。
   ⇒ 正對照一律餵**人造字串**給同一個偵測器，不碰任何實體檔案。
2. **前置狀態只有本機有**（v6.394 ⇒ v6.394a 修）——
   `tsconfig.json` 的 extends 目標是 `svelte-kit sync` 產物，而 CI 的 `npm test`
   跑在 `npm run build` **之前**。⇒ 守衛自己把前置狀態補齊，並加哨兵確認補成功。
3. **新檔在 commit 前不在追蹤集裡**（v6.396 ⇒ 本條）——
   ⇒ 跑全套前先 `git add`。

⚠ 三種的共同教訓：**判準不可以依賴「只有本機才有的狀態」**
（未追蹤的檔、build／sync 產物、尚未進 index 的新檔）。

---

## Rule 52（v6.398）：「寶可夢**身上附加的【X】能量卡**」一律走中央 host-aware 述詞

### 病灶
站長回報：超級噴火龍Xex｜烈獄狂火X **丟不掉新衝天能量**。
卡面：「將自己的場上寶可夢身上附加的任意數量的【火】能量卡丟棄，造成其張數×90點傷害。」
新衝天能量：「若附於【2階進化】寶可夢身上，則視為提供2個所有屬性的能量。」
超級噴火龍Xex 本身就是 Stage2 ⇒ 它身上的新衝天**就是一張【火】能量卡**。

根因不是漏了一張卡，是**同一個判準散成很多份**：
picker 端（`+page.svelte` 的 `getDiscardableEnergies`）自 v6.349 起已經走 host-aware 的
`preDiscardEnergyEligible`，但**手寫的 regPre**（不走 `registerSelfDiscardMultiply` factory 的卡）
各自留著一份「`pokemonType === 'X'` 或卡名含【X】」⇒ 玩家勾得到、引擎不認：丟 0 張、傷害 0。
全站 audit 一次抓到同型八處（烈獄狂火X／傾瀉茶／極降駕／放電／凍原堡壘×2／腎上腺力量／
腎上腺費洛蒙／火焰軍團），其中 `registerFieldDiscardMultiply` 連 picker 的 spec 都沒傳 filter。

### 規則
1. **場上附加**的能量要判屬性 ⇒ 一律 `energyProvidesType` 系（v6.398 起用中央
   `hostEnergyCardsOfType` / `hostHasEnergyType`，底層仍是 `energyProvidesType`）。
   ⚠ 禁 `pokemonType === 'X'`、禁 `卡名.includes('【X】')`、禁 `isEnergyOfType`、禁 `energyMatchesType`。
2. **牌庫／手牌／棄牌區**的能量卡沒有 host ⇒ `energyMatchesType` 這類 naive 判準才是對的，不要改。
3. 卡面寫「**基本**【X】能量」⇒ 基本能量沒有 host-aware 問題，naive 判準正確。
4. **單位維度分開看**（站長 v6.398 裁示）：
   ・卡面寫「能量**卡**」「其**張數**」⇒ 算**張**（新衝天只算 1 張，即使它視為提供 2 個能量）。
     同型：火箭隊的超夢ex｜擦除球「將…能量卡丟棄，增加其張數×60」。
   ・卡面寫「能量的**數量**／**個數**」⇒ 算 host-aware 的**單位數**（走 `countEnergyTypeHostAware`
     ／`totalEnergyUnits`；新衝天 on Stage2 = 2、燃火 on 進化 = 3、火箭隊 = 2、繁茂基本草 = 2）。
   ⚠ 這兩個維度**不可以混用**。判斷方法只有一個：回去讀卡面那一句寫的是「卡／張」還是「數量／個」。
5. 新增「丟能量」型招式時，picker 的 `ATTACK_PRE_DISCARD_CHOICE` spec 與 regPre 的 eligible
   **必須是同一組條件**。兩端不一致的症狀是「玩家勾得到、丟不掉、傷害對不上」。

### 守衛
`scripts/test-v6398-host-aware-energy-card.mjs`（行為端 A 組為主防線 ＋ C1 全站靜態掃描）。
⚠ C1 的三個豁免（走中央／卡面寫「基本」／按卡名精確比對）是**視窗級**的啟發式，
有已知盲點（同一視窗裡 basic 與非 basic 混寫時後者會跟著被放行，見該檔註解）。
**C1 綠 ≠ 全站沒有第二份判準**，主防線永遠是行為端。

### 順帶記下的兩份表（尚未收斂，列為後續版本的待辦）
`engine.ts` 的 `SPECIAL_ENERGY_TYPES`（cost 支付用）與 `energyTypeUnitsHostAware`（篩選／計數用）
是**同一批特殊能量規則的兩份表**：前者 21 種特殊能量收了 16 種，後者只 inline 了 6 種。
v6.398 只補了「夜光能量」（不補的話 engine 兩處收斂後會退化）。要動 cost 支付路徑風險高，另版處理。

---

## Rule 53（v6.399）：站長跑 bat 會 `git reset --hard origin/main` —— 未 commit 的改動會**全部消失**

### 事故（v6.399 開工兩小時後）
v6.398 push 完、我通知站長跑 `update-tournament.bat` / `update-admin-full.bat`，
同時**接著開工 v6.399**（依站長「連續作業」的指示）。站長跑了 bat 之後，
我在 v6.399 已經套好的三批 patch（新中央 helper ＋ 12 個註冊點 ＋ 兩個 local factory 刪除）
**整批消失**，四個卡檔的 mtime 全部回到 v6.398 的 commit 時間。

`git reflog` 是唯一的證據：
```
65440341 HEAD@{0}: reset: moving to origin/main      ← bat 幹的
65440341 HEAD@{1}: commit: v6.398 …
```
⚠ 我當下第一個念頭是「我的 patch 腳本沒寫檔」——**錯**。腳本每一步都報 OK 而且真的寫了，
是**之後**被 reset 掉的。**工作樹莫名回到 HEAD 時，第一件事是看 `git reflog`，不是懷疑自己的腳本。**

### 紀律
1. **通知站長跑 bat 之前，先把當下的工作 commit 起來**（本地 commit 就夠，push 與否另議）。
   要嘛 v6.N 已經 commit 完才通知，要嘛下一版先不要動工作樹。
2. **每一版的改動一律寫成可重跑的 patch 腳本**（`__m6a/vNNN_patchN.mjs`，精確字串 ＋ 命中數必須 === 1），
   不要用互動式編輯。這次能在五分鐘內原樣重建，就是因為三批 patch 都還在 `__m6a/`（untracked，reset 不會動它）。
3. `git reset --hard` 之後**重跑 patch 腳本前先確認 HEAD 對**（`git rev-parse HEAD`），
   否則錨點會對到別的版本。
4. ⚠ 同一個理由：**`__m6a/` 底下的東西不要 commit 進 repo**，它是我的工作區暫存（reset 免疫）。

---

## Rule 54（v6.401）：engine.ts 的還原器鏈，**剝除順序必須由新到舊**

> ⛔ **2026-10-01 已退休**（站長裁定，瘦身計畫 C2）：test-v6265 F4c 與 test-v6375 F0b 的 engine.ts 整檔位元組釘、
> `scripts/lib/engine-strip-v6394～v6438`（v6419／v6421 除外，見下）與兩支守衛裡的 v63xx 剝除器全部移除。
> 理由：v6.265、v6.375 **都沒有改 engine.ts 任何一個函式**，那兩條只是當時的範圍鎖；之後變成「每改一次 engine.ts 就要多寫一支還原器」。
> **以後改 engine.ts 不需要再寫還原器**；每一版改動仍由該版自己的行為守衛＋函式級判準守。
> 仍保留：`engine-strip-v6419.mjs`、`engine-strip-v6421.mjs`（test-v6361／test-v6369 用來釘它們自己的區段，本來就是函式級）。
> 以下內容只留作歷史紀錄。

### 病灶
`test-v6265` F4c／`test-v6375` F0b 對 `engine.ts` 做位元組釘：把每一版的合法改動逐一還原，
最後必須逐字等於 BASE blob。這條鏈長期以來是「舊 → 新」排的：

```
s5 = stripV6394(s4)   // 型別清理
s6 = stripV6398(s5)   // host-aware 能量卡述詞
s7 = stripV6400(s6)   // 特殊能量表
```

能運作只是因為**各版動到的區段剛好不重疊**。v6.401 把 `energyTypeUnitsHostAware` 整支重寫，
而 v6.398／v6.400 的哨兵**就寫在那一段裡** ⇒ 輪到 `stripV6398Engine` 時它的錨點早就不存在了，
整支守衛直接 throw（`第 1 組錨點命中 0 次`）。

### 規則
1. **新版的還原器一律插在鏈的最前面**：先把最新一版剝回上一版，再依序往回。
   v6.401 之後的正確順序是 `…→ stripV6401 → stripV6400 → stripV6398 → …`。
2. 每一支還原器的 pairs 都是「**這一版的樣子 ↔ 上一版的樣子**」——
   餵給它的字串必須**已經被所有更新的還原器處理過**，否則它看到的是未來的檔案。
3. 新增還原器時，**當場驗證整條鏈**：`strip鏈(現行 engine.ts) === git show <上一版 sha>:engine.ts`。
   v6.401 就是靠這個驗證抓到差 1 個字元的空行（合併兩組 pair 時少算了一個換行）。

### 順帶記下：**跑全套時不要同時跑 vite build**

v6.401 的全套跑出 1 支紅：`test-v6276` 的 F1（300 場大歸檔連打，斷言「讓路有效」）。
單獨重跑 **35 passed / 0 failed**。原因是我為了省時間讓 `npx vite build` 與全套同時在跑，
而那一條是**時序型**斷言（比較「有讓路」與「拿掉讓路」的耗時），機器被 build 吃滿 CPU 就會誤紅。

⇒ 紀律：**全套與 build 分開跑**；時序型守衛紅了先單獨重跑一次再判斷，
不要急著去改守衛的門檻（那會把真正的效能回歸一起放掉）。
⚠ CI 不受影響：deploy 的 build job 是「先 npm test、再 build」，兩者不同時。
### 順帶記下的 pair 合併陷阱
把「替換前半」與「刪除尾巴」兩組 pair 合併成一組時，**被刪掉那段前後的空行會算進去**。
合併後務必用第 3 點的整鏈驗證確認逐字相同，不要只看「有沒有 throw」。

### ⭐ v6.402 的實戰更新：衝突的**不一定是相鄰版本**
v6.402 動到 `getEffectiveHP` 裡 `hpAbilityEffective` 的 owner＋位置推導，而那一段正是
**v6.394**（型別清理）的第 1 組錨點 —— 中間隔了 v6.398／v6.400／v6.401 三版。
插在 v6.401 前面還不夠，必須一路排到 `stripV6394Engine` **之前**。

⇒ 新增還原器時，不要只看「上一版」：拿新的 pairs 逐一去搜**整條鏈上每一支還原器的錨點**，
凡是被本版改到的，本版就得排在它前面。（最省事的做法仍是第 3 點的整鏈逐字驗證 ——
順序錯了它會直接 throw 並指名是哪一支。）

---

## Rule 55（v6.402）：「**場上**寶可夢的屬性」一律問中央有效屬性述詞

### 病灶
v6.206～v6.208 建了 `getEffectivePokemonTypes`／`hasEffectivePokemonType`（雙重屬性、二重核心、
化石在場上是【無】），但只接了少數消費點；全站仍有數十處直讀 `card.pokemonType`。
v6.402 清掉「附有這張卡的【X】寶可夢」這一整族（龐克頭盔／渾厚鱗片／重試徽章／
硬岩【鬥】／伏特【雷】／燃料【火】／泡沫【水】／磁鐵【鋼】／暗影【惡】）。

### 規則（兩個維度，不可混用 —— 與 Rule 52 同型）
1. **場上**（戰鬥場／備戰）的寶可夢屬性 ⇒ 走中央 `fieldPokemonHasType(state, ownerIdx, inst, pool, type)`
   或 `getEffectivePokemonTypes`。`ownerIdx` 不確定時傳 `undefined`，由 `fieldOwnerIdxOf` 從 state 推，
   **不要自己猜一個 idx**（猜錯會讓特性消除閘查到另一邊的場面）。
2. **不在場上**的卡（牌庫／手牌／棄牌區、牌庫搜尋 filter）沒有 host 脈絡 ⇒ **直讀印刷屬性才對**，
   不可以改走中央述詞。
3. hook 的簽名拿不到 state 時，**加必填參數**逼呼叫端回去讀卡面（v6.206 的 `SpecialEnergyHolderCtx`
   模式；v6.402 把 `SPECIAL_ENERGY_RETREAT_MOD`／`SPECIAL_ENERGY_STATUS_IMMUNE` 也改成必填 ctx）。
   **不要**加選填參數 —— 那會靜默 fail-open，日後新呼叫端不傳就退回印刷屬性，而且不會有人發現。

### 「零行為變化」怎麼證明（本版用的方法，之後照抄）
會改變有效屬性的來源目前只有四個：狠辣椒ex（印刷【火】→【草】【火】）、
小碎鑽（印刷【鬥】→【鬥】【超】）、鐵轍跡（印刷【鋼】→【鬥】【鋼】，需要 G 標的「驅勁能量 未來」）、
化石在場上是【無】。⇒ 守衛 `test-v6402` 的 E2 拿**本版接上的每一個屬性條件 × 全卡池**逐格跑，
斷言差異為 0；E2b 用【超】當正對照，證明「零差異」不是因為接的其實還是印刷屬性（假綠）。
⚠ A2 另外把那三張卡的**印刷屬性**與「驅勁能量 未來 不在 H/I/J」逐字釘住 ——
卡池一變動，這個「零差異」的結論就要重新評估，守衛會當場翻紅。

### 同時清掉的三份重複判準（Rule 38）
・龐克頭盔：engine 主管線 ＋ effects 狙擊管線 → `punkHelmetReflectDamageFor`
・「超級進化ex 打非超級進化ex」：訂製背心 ＋ 豪邁炸彈 TOOL_ON_DAMAGED ＋ engine KO 路徑
  → `megaExAttackerAndNonMegaHolder`／`luxuryBombGateOk`
・`TOOL_DEFENSE_REDUCE_BY_TYPE` 的觸發判準：engine ＋ effects → `toolDefenseByTypeApplies`
・「inst 在誰的場上、哪個位置」：engine 內兩份 inline 迴圈 → `fieldSlotOf`

⚠ 守衛寫法的教訓（安慰劑型態 12 的新實例）：驗「兩處共用同一份判準」時，
**不要**寫成 `A(x) > 0 === central(x)` —— 兩邊都走同一支函式，把那支改壞了兩邊會一起變、斷言恆真。
要先釘死**具體值**（訂製背心 60／0／0），再附帶驗一致性。

### ⚠⚠ 差分掃描的輸入集：**「唯一會差的那一類」被排除掉 ＝ 空真**（v6.402 獨立審查抓到）

v6.402 的 E2 這樣寫：
```js
for (const [id, c] of pool) {
  if (!HIJ(c) || c.supertype !== 'Pokemon') continue;   // ← 化石是 Trainer，整類被跳掉
```
而【無】那一格**唯一**會出現「印刷 ≠ 有效」的就是化石（`fossilOnField → ['Colorless']`）。
⇒ 守衛宣稱「8 個條件一格都不差」，但它的輸入集剛好排除了唯一會差的那一類：
**把要守的東西改壞，這一條不會紅**（安慰劑型態 4 的變體）。

⇒ 通則：寫「零差異」型的差分守衛時，先問「**哪一類輸入會讓兩邊不同**」，
再確認那一類**確實在輸入集裡**，並把預期差異**明列**出來（`deepStrictEqual(diffs, want)`），
不要寫成 `deepStrictEqual(diffs, [])` —— 前者會在「差異變多、變少、換人」時都翻紅，後者只擋得住「變多」。

### ⚠ 「不可達」要釘在守衛裡，不要只寫在 commit 訊息

v6.402 說「化石雖然變成【無】，但重試徽章讀不到它」——這個結論靠兩個**卡池事實**：
① 化石 `attacks` 全部是空的 ② H/I/J 沒有「擲硬幣＋自身與備戰互換」的招式。
兩條都寫成守衛斷言（E2c），卡池一變就翻紅。**只寫在 commit 訊息裡的不可達，等於沒寫。**

### ⚠ 新增跨檔相依時，去看「誰會把那個檔換回 BASE」

v6.402 讓 `defense.ts` import `effects.ts` 的**新** export，結果 `test-v6334`／`v6337`／`v6338`
三支守衛的 HEAD-FAIL 直接 esbuild「No matching export」爆掉 —— 它們把「effects 子樹」換回 BASE，
而 `defense.ts` 在子樹**外**、也不在 CHANGED 逐檔清單裡 ⇒ BASE 的 effects.ts 配 HEAD 的 defense.ts。

這是同一支守衛上的**第三次**同型事故（v6.343 卡檔、v6.347 engine.ts、v6.402 defense.ts）。
⇒ 通則：**BASE 樹必須全部都是 BASE，半新半舊一定爆。** 新增「A import B 的新 symbol」時，
`git grep` 一下有沒有守衛會單獨把 B 換回 BASE；有的話，A 也要進那支守衛的 CHANGED。


---

## Rule 56（v6.404）：改一支**共用 helper** 的判準之前，先 grep 它**全部**的呼叫點，逐一對卡面

⚠⚠ **絕不可以相信那支 helper 上面那段註解說「消費端是誰」。**

v6.403 看到 `effects.ts` 的 `isExCard` 上面寫著「消費端是重磅驟雨／光子彈」，
就把整支從 `isRulePokemon` 換成 `isPokemonExCard`。事後獨立審查 grep 出真正的呼叫點：

| 呼叫點 | 卡面逐字 | 該用 |
|---|---|---|
| 謝米｜花之帷幔 ×2 | 「備戰寶可夢（**「擁有規則的寶可夢」除外**）…」 | `isRulePokemon` |
| 謝米｜精刺奇襲 | 「對手的備戰區的1隻**「寶可夢【ex】・【V】」**…」 | `isRuleBoxExOrV` |
| 爆焰龜獸｜灼燒盡／古劍豹｜上升利刃／密勒頓ex｜強子電光 | 「**寶可夢【ex】**」 | `isPokemonExCard` |

—— **註解點名的那兩張根本不走它**（重磅驟雨／光子彈走 `snipeAllOppExPost`），
而謝米的兩個效果被改錯方向，其中精刺奇襲相對前一版是**退化**。

⭐⭐ **一支 helper 被多個呼叫點共用，而那些呼叫點的卡面不是同一句時，正解是把 helper「拆掉」，
不是換成另一個述詞。** 共用 resolver／helper 的粒度天生解不了「一個 key 底下卡面不同」
（ptcg-card-audit skill：「effectKey 白名單的粒度天生解不了共用 resolver」）。
v3.67 把它接成 A、v6.403 把它接成 B —— **兩次都是同一個錯誤形狀**。

### 配套：守衛必須覆蓋到**每一個**消費端，否則就是安慰劑

v6.403 的守衛只釘了 10 個消費端，而那一版動到約 47 處 ⇒ 獨立審查設計的 8 個突變
（含「把本版最大一筆改動整個 revert」）**全部存活**。

⭐ 有效的做法是**簽章法**：挑幾張 fixture，讓候選的幾個述詞在它們身上的回答**兩兩不同**，
再對每個消費端斷言「它的簽章 === 卡面對應述詞的簽章」。任何一處被換成另一個述詞，簽章就會變。
（v6.404 用耿鬼ex／阿爾宙斯VSTAR／蒼響V／顫弦蠑螈 四張，讓
`isPokemonExCard`=1000、`isRuleBoxExOrV`=1110、`isRulePokemon`=1100 ⇒ 一次釘住 30 個消費端。）

### 附帶：中央 `stripCommentsBlankChecked` **只剝整行註解，不剝行尾註解**

所以**不要在行尾註解裡寫違規字面**（`// 原本是 subtype === 'ex'`），
否則「不得出現某字面」的 lint 會對自己的註解假紅（安慰劑型態 6 的反面）。

---

## Rule 57（v6.405）：用「切片」改一段程式碼之前，先斷言切掉的內容**不含不該刪的東西**

v6.405 改德爾塔之禮時，用「從註解 anchor 切到下一個 `regR(` 」的方式替換整段，
結果把夾在中間的 **`regPost('超級烈空坐帽子|德爾塔之禮')` 註冊點一起刪掉了** ——
tsc 只報「參數個數不符」，完全看不出招式已經沒有註冊。

⭐ 切片替換一律要做兩件事：
1. `ok(slice.length < N, 'anchor 可能失效')`（長度上限）
2. **明列「切掉的那一段應該含有什麼、不應該含有什麼」**
   —— 例如「不得含 `regPost(` / `regPre(` / `reg(`」，否則就是把註冊點吃掉了。
3. 改完用 `git cat-file -p <BASE>:<path>` 取 BASE 做一次 diff，**逐行看被刪的是不是只有預期的那些**。

---

## Rule 58（2026-09-19）：本機驗全套用 `scripts/run-tests.mjs`，**不要**再分批跑 `npm test`

### 為什麼
`npm test` 那條鏈已經 36,619 字元、738 步。**Windows cmd.exe 的單行上限是 8191 字元**，
所以在站長的本機上它根本起不來（實測錯誤碼 -4064，一步都沒執行）。
過去的做法是「一批 8~14 支分批跑」——那不只慢（序列 38.3 分），還有一個更糟的性質：
**分批的邊界是人選的**，漏掉哪幾支不會有任何東西告訴你。

### 怎麼用
```
node scripts/run-tests.mjs                      平行跑（預設 6 workers，實測 12.5 分）
node scripts/run-tests.mjs --workers 1          序列基準（38.3 分）
node scripts/run-tests.mjs --baseline <json>    跑完逐支比對基準
node scripts/run-tests.mjs --list               只印清單與分類
node scripts/run-tests.mjs --clean-residue      清主樹殘檔（預設 dry-run，--apply 才動）
```

### 不可以動的三件事
1. **清單只能從 `package.json` 的 `scripts.test` 解析**，不可以自己 `readdirSync('scripts')`
   —— 鏈上有 738 步而 `scripts/` 有 884 個 .mjs，自己列目錄會跑到沒上鏈的孤兒、也會漏掉
   刻意重複的步驟。解析判準在 `scripts/lib/chain-parse.mjs`，只有那一份（Rule 38），
   `test-runner-and-chain-hygiene` 的 C1/C2 在守它。
2. **沙盒的 repo 一定要在磁碟機代號的子目錄**（`P:\repo`，不是 `P:\`）。
   `dirname('P:\src')` 回 `'P:\'`（磁碟機根一定帶尾斜線），而主樹的 `dirname` 不帶
   ⇒ 全 chain 有 23 支用 `slice(ROOT.length)`、4 支用 `ROOT.length + 1`，
   放在代號根會把 `src` 切成 `rc`（實測 test-v6368 就是這樣炸的）。
3. **`snapLevel` 必須在 `isFile()` 之前擋掉 SKIP_DIRS**。git worktree 裡的 `.git` 是**檔案**，
   一旦進了快照，回復邏輯會把它當「不在清單的新增檔」刪掉，整個沙盒的 git 就廢了。

### 三種 skip 標記不可以混用
| 標記 | 意思 | 來源 |
|---|---|---|
| `SHALLOW-SKIP` | 拿不到 git 歷史 | `scripts/lib/base-blob.mjs` |
| `PLATFORM-SKIP` | 作業系統做不到 | test-v6263 ④ |
| `ENV-SKIP` | 執行環境缺東西（**CI 上會 throw**） | `scripts/lib/env-skip.mjs` |

⚠ test-v6304 曾借用 `shallowSkip()` 來報「這台機器沒有 playwright」，害
「SHALLOW-SKIP 必須為 0」這個硬判準釘不住（本機恆有 2 次）。分開之後本機 SHALLOW-SKIP 回到 0。
**新增 skip 路徑時先問：這三種哪一種？都不是就再開一種，不要挪用。**

### 全站掃描型守衛的母體
一律問 `scripts/lib/tracked-scope.mjs` 的 `filterNotIgnored()`（＝「git 有沒有忽略它」），
**不要用檔名樣式濾**。樣式濾會漏掉站長手寫的 `_repro_*.mjs`，而那些檔一旦被
`git add -A` 就會進版控，正是最需要被掃的。
⚠ 母體換判準時要同時補**下限斷言**與**正反對照**（未忽略的新檔必進母體、已忽略的殘檔不得進），
否則「濾過頭」是靜默的假綠。

---

## Rule 59（2026-09-19）：**重用**一個 git worktree 沙盒時，HEAD/index 要用 `reset --mixed` 對齊，而且失敗必須大聲

平行 runner 的 `--keep` 會把沙盒留下來重用。重用時要把沙盒拉回主樹的 sha，
原本寫的是：

```js
try { git(['checkout', '-q', '--detach', headSha], sb); } catch { /* tree 相同時是 no-op */ }
```

那句註解**是錯的**。真正的失敗原因是：上一輪的同步步驟已經把主樹位元組
（含未 commit 的改動與未追蹤檔）複製進沙盒工作樹了 ⇒ checkout 一定會說

```
error: Your local changes to the following files would be overwritten by checkout
error: The following untracked working tree files would be overwritten by checkout
Aborting
```

而**每一次**都被那個空 catch 吞掉（安慰劑型態 2：無差別 try/catch）
⇒ 沙盒的 HEAD 與 index 從此**永遠**停在第一次建立時的 sha。

### 為什麼這是真的假綠，不是無害
站內有守衛讀的是 **index**（`git ls-files`）而不是 HEAD。⚠ 這份清單我第一版寫成「3 支」，
獨立審查抓到**漏列兩個**，實際是 5 個來源：

| 來源 | 指令 | 守什麼 |
|---|---|---|
| `lint-eol-anchors:220` | `ls-files -z scripts` | 掃 `scripts` 全體的 EOL 錨點（母體） |
| `test-v6130:44,49` | `ls-files` / `--others` | `static/music` 母體 |
| `test-v6272:890` | `ls-files --others` | `src`/`static` 未追蹤檔 |
| `test-v6378:124` | `ls-files --others` | `static/music` 殘檔 |
| `lib/eol-agnostic.mjs:140` | `ls-files --eol` | 經 `committedEolIsLf` 被 **12 支**守衛使用 |

⭐ 所以 `test-sandbox-head-index` 的 **D 組**現在**動態掃一次**與清單雙向比對：
新來源沒被記下來要紅、清單留了不存在的條目也要紅。**寫在註解裡的清單一定會過期，
要嘛不寫，要嘛配一個過期偵測。**

⚠ 還有一個反向的後果沒被講到：`ls-files --others --exclude-standard` 在**舊 index** 下
會把「新版才加入追蹤的檔」誤判成未追蹤 ⇒ 舊寫法除了假綠，也埋著 v6272／v6378 的**假紅**。
舊 index 裡沒有的新檔案**整批不會被掃到**，而 exit code、PASS/FAIL 條數、雙指紋
三個判準**全部不變** ⇒ runner 自己的三道驗收（主樹硬差異／輸出指紋／skip 標記）
一道都看不出來。

實測（2026-09-19，主樹 `4763aae1`、沙盒 w1 停在 `a47ee043`）：
主樹 index **1421** 檔、沙盒 index **1415** 檔，差的正是最近三版新增的 6 支
`scripts/*.mjs` ⇒ 它們在重用沙盒裡完全逃過 `lint-eol-anchors`。

### 正解
```js
git(['reset', '--mixed', '-q', headSha], sb);   // 移動 HEAD ＋ 重寫 index，不碰工作樹
```
`reset --mixed` **完全不動工作樹**（工作樹本來就該由隨後的逐檔複製決定），
所以不會被髒檔擋下來；**不可以再吞例外**，失敗就 throw。
並補上與主樹側對稱的後置斷言：`rev-parse HEAD === headSha` 且 `diff --cached --quiet HEAD`。

### 通則（比這個 bug 本身更重要）
1. **任何 `catch {}` 都要問「它實際上吞掉的是什麼」**，而不是相信旁邊那行註解說的。
   寫 catch 的時候就去**實際製造一次**那個例外，看看訊息是不是你以為的那個。
2. **「三道驗收都是綠的」不等於沒問題**：exit code／條數／指紋三個判準對「母體變小了」
   是完全盲的（安慰劑型態 4 的變形：空真）。凡是會改變**掃描母體**的東西
   （index、檔案清單、live set），都要有一條**獨立的母體下限／一致性斷言**。
3. **母體有兩半，兩半都要有後置斷言。** HEAD/index 只是一半，**工作樹是另一半**。
   `syncSandbox` 原本把「主樹讀不到這個檔」與「沙盒這個檔刪不掉」都靜默 `continue`／
   空 catch 吞掉 ⇒ 沙盒母體悄悄變小或變大，三道驗收一樣全盲。現在：
   - 同步時收集 `missing` / `undeleted`，任一非空就 fail-fast；
   - 同步完跑一條 `git -C sb ls-files --deleted` 必須為空（一個指令釘死「沙盒少了追蹤檔」）；
   - `restoreSandbox` 的兩個空 catch 改成收集 `failed`，並列為**硬判準**
     （回復失敗 ⇒ 那個沙盒從此與其他沙盒不同構，「消除順序相依」的保證靜默失效）。
4. **「大聲」要配一次 retry。** `index.lock` 是暫態的。實測（2026-09-19 本版第一次全套）
   `.git/worktrees/repo4/index.lock` 是當天 05:36 留下的 **0 位元組殘檔** —— 舊的空 catch
   把它吞了一整天，沒有人知道 w5 那個沙盒從那時起就沒被對齊過；改成 throw 之後它
   立刻炸出來（好事），但為一顆殘檔賠掉整輪 13 分鐘太貴 ⇒ 重試一次，兩次都失敗才 throw，
   而且訊息要指出「去哪裡看」。
5. 守衛 `scripts/test-sandbox-head-index.mjs`（31 PASS / 0 FAIL）：A 組守靜態形狀，
   B 組**真的開一個 git repo** 證明「舊寫法必敗、失敗被吞就是假綠」，D 組守清單不過期；
   突變測試 `scripts/mutcheck-sandbox-head-index.mjs` **17/17 全殺**。

### ⚠⚠ 最值得記的一條：**寫來抓安慰劑的守衛，自己也會是安慰劑**
獨立審查對這支守衛做了 5 個突變，**4 個存活**，其中兩個特別難堪：

1. `/catch\s*\{\s*\}/` 抓不到 `catch { /* … */ }` —— 因為
   `stripCommentsBlankChecked` **只空白化整行註解，不剝行內註解**，
   而那正是 **BASE 的原形**。也就是說「不得空吞例外」這條偵測，
   對它想抓的那個歷史案例本身是**瞎的**。（`catch (e) { }` 也抓不到。）
2. 後置斷言的判準只檢查「那兩個 git 指令的字串有沒有出現」，**不檢查 throw 還在不在**
   ⇒ 把 `if (…)` 改成 `if (false && …)`（最自然的「暫時關掉來 debug 然後忘了打開」）
   守衛照樣全綠。

⭐ 三條可推廣的做法：
- **正對照要逐項給**，每個樣本只違反一項。餵「多項全犯」的樣本時，掏空其中任何一項
  偵測之後它仍會回 `>= 2` 條而照樣綠（安慰劑型態 12 的變形）。
- **判別式要真的有鑑別力**：`miss.length === 1 && /HEAD/.test(miss[0])` 裡的 `/HEAD/`
  是裝飾 —— 兩則訊息都含 "HEAD"。改成 `/rev-parse/` 才分辨得出。
- **窗口型判準要截斷**：第一個 probe 的 400 字窗若不截到下一個指令，會借用第二個斷言的
  `throw` 而永遠通過 ⇒ 兩條 probe 不獨立。突變 M9b 專門守這件事。
- **突變的 anchor 必須恰好出現一次**：不唯一時 `replace` 只改掉第一處 ⇒ 突變只做了一半，
  「紅在預期那一條」成立的原因就不是你以為的那個。mutcheck 現在對每個 anchor 斷言計數。

---

## Rule 60（2026-09-19）：讀歷史 blob 的中央 helper，不可以把「git 壞了」當成「拿不到歷史」

`scripts/lib/base-blob.mjs` 的 `_git()` 原本寫：

```js
try { … } catch { return { ok: false, out: '' }; }
```

**吞掉一切** git 失敗，一律降級成「拿不到歷史」⇒ 呼叫端印 `SHALLOW-SKIP` 跳過那一段，
而 **條數不變、整體綠燈**。問題是「物件不在」只是眾多失敗原因裡的一種：
git 不在 PATH、這裡不是 git repo、`.git/**/index.lock` 殘留、權限不足、maxBuffer 爆掉，
全部長得一模一樣。而這支 helper 有 **72 支守衛**在用。
（與 Rule 59 修掉的 `createSandbox` 空 catch 是**同一個**安慰劑型態 2，規模大一個數量級。）

⚠⚠ CI 自 `fetch-depth: 0` 那一版起已經是完整 clone ⇒ `SHALLOW-SKIP` 應該恆為 0。
這時候任何一次「非預期失敗」被當成淺複製跳過，就是不折不扣的假綠。

### ⚠⚠ 不能用 exit code 分辨，只能看 stderr 的文字
實測（git 2.34）：

| 情境 | exit | stderr |
|---|---|---|
| `cat-file -e` 物件不存在 | **128** | `fatal: Not a valid object name …` |
| `cat-file -p sha:不存在的檔` | **128** | `fatal: Not a valid object name …` |
| `ls-tree` 不是 tree | **128** | `fatal: not a tree object` |
| **不是 git repo** | **128** | `fatal: not a git repository …` |

全部 128。⇒ 想分流就**必須**把 stderr 接成 `'pipe'`（原本是 `'ignore'`，連依據都拿不到）。

### 正解：**三分類**（`classifyGitFailure`，判準只有這一份）
| 類別 | 判準 | 處理 |
|---|---|---|
| `miss` | 明確的「物件／路徑不在」（白名單 `EXPECTED_MISS`） | 靜默回 `ok:false` —— 這就是淺複製要跳過的那件事 |
| `env` | 明確的「環境壞了」（黑名單 `ENV_BROKEN`、或 `ENOENT`） | **throw**，訊息帶 git 自己的 stderr |
| `unclear` | 兩邊都對不上（最典型：git 可執行但 exit≠0 而且**沒有任何 stderr**） | 回 `ok:false`（保住「拿不到歷史時條數不變」），但印 `⚠⚠ GIT-UNCLEAR` 並計數 |

⚠ 順序是 **env 優先於 miss**（突變 M3 在守這件事）。
⚠ `soft` 模式另外存在：任何失敗都回 `ok:false` 不丟 —— **只給純診斷用途**
（`isShallowCheckout` 只是拿來寫訊息，不該把整支守衛炸掉）。

### ⚠⚠⚠ 為什麼一定要有 `unclear` 這一類（第一版把 CI 弄紅的那個錯）
第一版只有「miss 就跳過、其餘一律丟」，結果 **本機全套 738/738 全綠、CI 的 `npm test` 紅**。
原因：`test-v6263-shallow-clone-ci-guards` 的 ④ 會把 `git` 換成 `#!/bin/sh\nexit 1` 的
**PATH shim**，實跑 5 支守衛並斷言**條數完全相同** —— 而那一段
**只在 POSIX 跑**（Windows 的 `execFileSync` 套不上無副檔名的 shim ⇒ PLATFORM-SKIP）
⇒ **在 Windows 本機永遠看不到，CI 才會執行**。
那個 shim 是「git 可執行但失敗、沒有 stderr」，被歸成 env ⇒ 丟 ⇒ CI 上那 5 支集體爆掉。

⭐ 兩個教訓：
1. **「git 完全不能用」本來就是「拿不到歷史」的極端情況**，不是環境異常的證據。
   改一個中央 helper 的**失敗語意**時，要先去看「誰在依賴舊語意」——
   這裡依賴它的是一條 CI-only 的行為端斷言。
2. **本機全綠不等於 CI 會綠**：站內有整段守衛是 `PLATFORM-SKIP`（只在 CI 跑）。
   動到那些段落守的東西時，本機的 738/738 **不構成證據**。
   驗法：在 Linux 上用同樣的 shim 實跑受影響的守衛，比對 `real` 與 `nogit` 的條數
   （實測 v6224 12/0 vs 12/0、v6230 15/0 vs 15/0，exit 都是 0）。

⚠ 反向也要守住：**預期的「物件不在」絕對不可以改成丟** —— 那樣 72 支守衛在淺複製環境下
會集體爆掉，是另一種災難。守衛 `scripts/test-base-blob-git-errors.mjs` 的 B3/B4 就是在釘這一條。

### ⚠⚠ 白名單漏列一個樣式，當場打斷 8 支守衛（同一版就踩到）
`EXPECTED_MISS` 第一版只寫了 `Not a valid object name` 那一路，漏掉**最重要的那一個**：
**檔案在工作樹裡存在、但 BASE 那顆 commit 沒有**（＝本版新增的檔），git 給的是

```
fatal: path 'src/lib/game/copy-attack.ts' exists on disk, but not in '<sha>'
```

而不是 `Not a valid object name`（後者只在「磁碟上也沒有」時出現）。
跑全套時當場打斷 8 支（v6337／v6384／v6391／v6392／v6267／v6336／v6233／v6273）。

⭐ 教訓（安慰劑型態 10 的變形）：**枚舉語義不要枚舉字面** —— 同一件事「這個路徑在那顆
commit 上沒有」，git 會依「磁碟上有沒有」給出**兩種**訊息。
⭐ 白名單漏列 ⇒ 假紅（吵但安全）；黑名單漏列 ⇒ 假綠（回到要修的問題）。所以這裡刻意選
白名單，並由守衛的 B4／B4b **兩種樣式都釘住**，B4c 再正對照「這兩個情境真的走不同訊息」
（否則 B4b 與 B4 是同一件事，等於白測一次 —— 安慰劑型態 12）。

### 守衛
`scripts/test-base-blob-git-errors.mjs`（23 PASS / 0 FAIL）：A 組守靜態形狀（逐項正對照），
**A2 組是 `classifyGitFailure` 的表格測試**（10 筆，三類都涵蓋，含 PATH shim 那一筆），
B 組**真的開一個 git repo** 驗四件事——正常路徑讀得到內容、預期的不丟、非預期的要丟且訊息
帶得到 stderr、純診斷的不丟。突變測試 `scripts/mutcheck-base-blob-git-errors.mjs` **11/11 全殺**
（含 M3c：把 `exists on disk, but not in` 從白名單拿掉 ⇒ B4b 必紅；
**M3d：把 `unclear` 也歸成 `env` ⇒ A2 必紅**，把「第一版弄紅 CI」的那個錯釘死；
M3：`EXPECTED_MISS` 放寬 ⇒ 只有 A2 紅而 B5/B6 維持綠，證明「env 優先於 miss」這個順序是有意義的；
M7：把測試檔案的內容換掉，證明「真的讀得到內容」不是「ok 為真就算過」的恆真）。

### 通則
**任何「降級／跳過」的分支，都要問它涵蓋的失敗原因是不是只有一種。**
只要不只一種，就得分流；分不出來的話（例如 exit code 全一樣），先去把分辨的依據接回來，
而不是把整叢失敗原因合併成一個樂觀的結論。

---

## Rule 61（2026-09-19）：Playwright 的中央閘、過渡期三把手，與「skip 標記」的計數

### 一、10 支守衛的 PW 段，從實裝那天起**沒有在 CI 上執行過**
`playwright` 不在 `package.json` 的 devDependencies ⇒ CI 的 `npm ci` 根本不會裝它
⇒ v6285／6286／6293／6296／6297／6301／6302／6303／6304／6306 的 PW 段全部走 SKIP。
而且它們**各寫各的 gate**（四種形狀、十份判準），skip 也各印各的
⇒ 平行 runner 想對「skip 標記」下硬判準時抓不到它們。

⭐ 收斂到 `scripts/lib/pw.mjs`（Rule 38）。三種模式，由 `PTCG_PW` 控制：

| 模式 | 意思 |
|---|---|
| `off`（**目前預設**） | 刻意不跑 PW 段，走 `envSkip` ⇒ 行為與「沒裝 playwright」完全相同 |
| `auto` | 有就跑；模組或瀏覽器缺一 ⇒ `envSkip`（本機可接受、CI 會 throw） |
| `strict` | 一定要能跑，缺任何一項都 `envSkip` ⇒ CI 上必然翻紅 |

### ⚠⚠ 二、「模組在」不等於「跑得起來」
`chromium.executablePath()` **不吃 channel 參數** —— 實測不論傳不傳
`{channel:'chromium-headless-shell'}`，回的都是**完整 chromium** 的路徑
（`ms-playwright/chromium-<rev>/chrome-win64/chrome.exe`）。而那 10 支一律
`launch({ channel: 'chromium-headless-shell' })`，裝的也只有 headless shell
⇒ 拿 `executablePath()` 存不存在當判準會**永遠判成沒有**。
而 headless shell 的目錄名帶 build 號（`chromium_headless_shell-1243`），寫死就是
安慰劑型態 9（pin 死版本號）。
⇒ **唯一可靠的判準是真的 launch 一次**（`pwLaunch` 把 launch 包進閘裡，
並把 browser 回傳給呼叫端重用，不會多花一次啟動）。

### 三、過渡期的**三個把手必須一致**（`test-pw-gate` 的 B0 在守）
2026-09-19 第一次真的把瀏覽器裝起來跑，`test-v6301` 的 375×812 版面量測就紅了
（按鈕群最右緣 333.97 vs BASE 356）。那些紅燈要逐條判「真退化 vs 環境相依
（Rule 40 上移判準）」，在判完之前不能讓它們擋住 deploy。所以：

1. `scripts/lib/pw.mjs` 的 `PW_DEFAULT_MODE === 'off'`
2. `deploy.yml` 主 chain 的 `PTCG_PW: 'off'` ＋ `PTCG_ALLOW_ENV_SKIP: '1'`
3. `deploy.yml` 的 **continue-on-error 獨立 step** 跑 `scripts/run-pw-guards.mjs`（`PTCG_PW=strict`）

⭐ 收尾時三者**一起改**；改一個忘了另外兩個，B0 立刻翻紅。
⚠ 那個獨立 step **刻意不設** `PTCG_ALLOW_ENV_SKIP` ⇒ 瀏覽器沒裝成功時 `envSkip` 會 throw
⇒ step 翻紅（被 continue-on-error 承接），而不是靜默 SKIP 之後假裝有在守。

### ⚠⚠ 四、這支守衛自己踩到的兩個安慰劑（突變測試當場抓出來）
1. **掃 `deploy.yml` 沒有先剝 `#` 註解**（安慰劑型態 6）——
   yml 的註解裡就寫著「⭐ 修完之後要刪掉 `PTCG_PW: 'off'`」，於是把**真正那一行**
   註解掉之後，判準仍然從註解裡讀到它 ⇒ 突變存活。
   ⭐ **掃設定檔一律先剝該格式的註解**，並配一條「只有註解提到時不得算數」的正對照。
2. **判準窗口太寬，從隔壁行借字** —— 快取那一條原本寫成
   「`actions/cache@vN` 之後 300 字內出現 `ms-playwright`」，於是把 `path:` 改壞
   （指到別的目錄）之後，判準仍然從下一行的 `key: ms-playwright-…` 讀到那個字。
   ⭐ **要釘哪一行就直接釘那一行**（`/^\s*path:\s*~\/\.cache\/ms-playwright\s*$/m`）。

### ⚠ 五、`skip` 標記的計數只能認**行首的標記行**
runner 原本用 `out.match(/ENV-SKIP/g)` 整篇 grep ⇒ 把兩種東西一起算進去：
- 守衛的斷言**標題**（`test-v6304` 的 F1 寫著「沒有瀏覽器就 ENV-SKIP；CI 上會翻紅」）
- `env-skip.mjs` 在 process exit 印的 `⚠⚠⚠ [ENV-SKIP] 本次執行有 N 段…` 總結行

⇒ 本機基準「ENV=5」裡有幾次其實是**文字**，不是 skip。
⭐ 改成 `^[ \t]*⚠⚠ (SHALLOW-SKIP|PLATFORM-SKIP|ENV-SKIP)\b`，只認實際印出的那個樣式。
⭐ **通則：凡是「數某個標記出現幾次」的判準，都要釘住它的完整樣式（含行首），
不能整篇 grep 關鍵字** —— 註解、標題、總結行都會混進來。

### 六、`<代號>:\tmp` 納入每支跑完的回復範圍
三支硬寫 `/tmp/measure-*.json` 的守衛（v6297／v6303／v6304）在 PW 段真的跑起來之後，
會往 `<代號>:\tmp` 寫檔（Windows 的 `/tmp/x` 相對於**當前磁碟機**解析 ⇒ cwd 是 `P:\repo`
就落在 `P:\tmp`）。那是 runner 自己造的、per-worker 的拋棄式目錄，不跨 worker，
所以不是「污染別人」的 escape；真正的風險只有**同一個沙盒內的順序相依**。
⇒ `restoreTmp()` 在每支跑完清掉那裡新增的檔，escape 面改列 allowed（列報不擋）。
實測：修前 escape 3（硬判準紅），修後 escape 0。

---

## Rule 62（v6.421）：終局一律可「收回重判」—— 提早寫下的終局不是最終結果，防守方全滅不得跳過招式剩下的效果

### 背景（正式站 v6.420 可重現的三個 bug）
1. `engine.ts` 防守方最後一隻被打倒時 `if (_koEnd) return _koEnd;` ⇒ 招式的 **postFn 整段被跳過**：
   密勒頓｜打雷（這隻寶可夢也受到30點傷害。）自傷沒套上、判攻擊方勝；未知圖騰｜神秘信號「多獲得1張」少拿。
2. `addPendingPrize`／`takeSpecificPrizes` 取完獎賞當下就寫 `game-over` ⇒ 末端 `sanityKOSweep` 被 gate 掉
   ⇒ 攻擊方帶著「傷害 ≥ HP」留在終局盤面（**zombie**）而被判勝。
3. 攻擊方最後一張獎賞是**正面朝上**（開 take-prize-choose picker）⇒ 延後與 sweep 都被 pendingSelection 擋住（fable 抓到）。

### ⭐ 正確做法（全部走 v6.361 的中央管線，不另寫一份判定）
- 任何「本 action 才寫下的終局」若還有事情沒結算，一律用 **`liftEndgameForOnKoV6361`** 收回（留 fail-safe 還原值），
  結算完由 **v6.361 中央判定**（`judgeEndgameV6361` ＋ `applyEndgameVerdictV6361`）重判。
- 延後條件（`v6421-defer-endgame-zombie`）三條，缺一不可：
  on-KO 佇列非空｜`hasUnresolvedKnockout(next,pool)`（zombie）｜`centralVerdictIsDrawV6421(next)`（中央會判平手、盤面卻寫某方勝）。
- zombie 判準 **`isZombieKO` 只有一份**（sanityKOSweep 戰鬥場／備戰兩處＋延後判斷共用；Rule 38）。
- picker 開著而終局已判出 ⇒ `v6421-sweep-zombie-under-picker` 照樣掃；**位置必須在 v6.376 持有者快照 clear 之前**
  （clear 必須在本 action 最後一次 sanityKOSweep 之後，否則 樂天河童｜生機森巴 型最大 HP 會被重算殺掉；test-v6376 D4）。
- `centralVerdictIsDrawV6421` 只處理「→平手」方向，直接呼叫 `judgeEndgameV6361(s, true)`，不另寫 noMon。

### ⭐ 站長裁定（逐字，勿重推）
- v6.419：雙方同時取完 ⇒「統一成平手」（有沒有 picker 同解）。
- v6.420：「單方取完6張獎賞、而同一瞬間該方自己也沒有寶可夢可上場 … 應該判定為雙方平手」。
- v6.421：自傷招式取完獎賞同時自己昏厥且無備戰 ⇒「也判平手」；**自己離場**（喵喵ex｜夾尾巴逃跑 放回手牌）同樣涵蓋。
- 雙方都取完 ⇒ 依放置規則（PTCG_RULES.md L622-624 利歐路｜突擊）：只有一方可放置 ⇒ 該方勝；都可／都不可 ⇒ 平手。

### ⚠ postFn 在「防守方全滅」時跑是安全的
一般 KO（有備戰）本來就是「清空戰鬥位 → 跑 postFn → 最後補位」，全滅只是「備戰也空」，不是新狀態。
全卡 smoke（1216 個 ATTACK_POST、固定亂數 mulberry32(hash(key))）證實 0 丟例外。
⚠ 比較 HEAD／BASE 勝負差異時**一定要固定亂數**，否則擲幣招式會製造假差異（嗡嗡榍石實例）。

---

## Rule 63（v6.421）：KO 獎賞一律由「被打倒那隻的主人的**對手**」取得 —— 禁止寫死 attackerIdx

`hitBenchAll`／bench-hit 兩處寫死 `addPendingPrize(s, attackerIdx, …)` ⇒ 招式打倒**自己的**備戰時，攻擊方替自己的昏厥拿獎賞
（固拉多｜大地裂破、穿山王｜地震、焚焰蚣｜燃燒熱浪、電飛鼠｜天空波、麒麟奇｜雙向頭擊）。KO 級、直接加速自己獲勝。
- ⭐ 一律走 `koPrizeTaker(koOwnerIdx)`（effects.ts，只有一份）。
- ⭐ **語義掃描法**（不是 grep 字面）：B 方全放 TANK（不會倒）、A 方備戰放殘血 TINY，全招式打一次；
  「A 取了獎賞但 B 一隻都沒倒」⇒ 必定是替自己取。白名單只有 月亮伊布ex｜縞瑪瑙（卡面本來就是「獲得1張獎賞卡」），且附卡面證明。

---

## Rule 64（v6.422）：終局收尾只有一處（`finalizeEndgameV6422`），而且只能改「本 action 新增」的東西

- 位置：`applyActionImpl` 末端 `return next` 之前、`next.phase === 'game-over'` 時（開頭對 game-over 早退 ⇒ 必為本 action 才判出）。
- ① 殘留 `pendingSelection`／`pendingChainQueue`（含**只有佇列殘留**、含**值為 undefined 但 key 還在**）一律 `delete`，
  不寫 `undefined`（v6.417 同理由：buildRoomPatch 會走 set 而不是 del）；`null` 不動。
- ② 與最終結果不一致的提早勝利宣告（句尾「獲勝！」）改成「（勝負待效果結算完畢後判定）」，事實前半句保留。
  - ⚠ **只動 index ≥ prev.log.length 的行**：之前的紀錄已經推上伺服器，delta PUT 只送 `logAppend`。
  - ⚠⚠ **用兩位玩家的實際名字做後綴比對，禁止用 regex 猜名字**：玩家名稱可以含全形逗號（伺服器只截長度），
    `/，([^，]+) 獲勝！$/` 會把「小明，大王」切斷、把正確宣告誤改（fable 實測）。兩個名字互為後綴時取較長者。
  - 雙方同名 ⇒ 有勝方時分不出是誰 ⇒ 不改；只有平手才改。
- 房間棄權／離開路徑（room.ts、room-oracle.ts）不經 applyActionImpl —— 目前各消費者都 gate 在 phase==='playing'，列管。

---

## Rule 65（v6.420～v6.423）：所有可拖曳的東西只走 `src/lib/modal-drag.ts`，並且一律夾在畫面內

- 夾制規則：**整個視窗留在可視範圍內**（不是「留一角」—— 實測留 72px 時右上角的 ✕ 仍會出畫面）；垂直上緣一律 ≥ 0。
- 位移用 **CSS `translate` 屬性**，不是 `transform`（勝負視窗／進化選單本來就靠 transform 定位，會被蓋掉）。
- 例外：手機直式聊天面板用 `mode:'margin'`（v5.626：iOS 上 position:fixed ＋ transform 會破壞面板內捲動）。
- 浮動**按鈕**（本身就是 `<button>`）用 `wholeNode:true`；輕觸門檻 `threshold`（FAB 12px／v5.591、對手回合按鈕 5px／v5.057）；
  拖曳後緊接的 click 由中央吃掉，**旗標必須 setTimeout 0 過期**（否則拖曳被中斷時會吃掉下一次真點擊——突變實證）；
  `stopPropagation`（v5.231 防穿透）；`overlay:false`（不遮擋畫面的元件不可去動祖先的 `dragged`）；
  位置保存用 `initial`＋`onEnd`，掛載後與 resize 時夾制並回報。wholeNode 不可 `preventDefault`（部分瀏覽器不產生 click）。
- 資訊類視窗務必有 ✕；載入中的視窗也要有 ✕，而且關掉後遲到的回應不可把它彈回來（請求序號）。
- ⚠ Svelte scoped CSS：以 `.dragged` 開頭的規則會被當 unused 刪掉 ⇒ 要寫出祖先（`.selection-overlay.dragged …`）。
- ⚠ Playwright：Chromium 會把 `translate: 2px 0px` 正規化成 `2px` ⇒ 斷言要接受兩種寫法。

---

## Rule 66（2026-09-21）：守衛與流程的五個新教訓（v6.418～v6.423）

1. **掃描窗口用「元素自己的子樹」，不可以固定取 N 個字元** —— test-v6420 的 overlay 掃描器取 900 字元，
   把後面的**兄弟元素**（新放的對手回合按鈕）算進去 ⇒ turn-banner-overlay 被誤判。改成 div 開合配對（上限不變）。
2. **新防護層會蓋住舊守衛的觀測點**（Rule 40 第 3 型再現）—— v6.422 收尾層清掉終局佇列後，test-v6419 E1
   「佇列仍留著別人的 picker」必紅。改成兩層各自驗（行為：沒被當成取獎賞結清；結構：`_restQ` 過濾式逐字），不放寬。
3. **突變存活要誠實分類**：
   - 等價突變（例：`centralVerdictIsDrawV6421` 放寬成任何勝負都收回 —— 同勝方重判結果相同）照實寫進守衛檔頭；
   - 被突變證實是**死碼**的分支要刪掉（v6.422 第一版的 `sameNames` 在 regex 版是死碼）；
   - 「前置不成立就恆綠」的條目要先斷言前置（例：拖不動時 click 本來就不會發生 ⇒ 先斷言真的有拖動）。
4. **全套在使用者 Linux VM（device_bash）跑的方式**：`/tmp/w407`＋`/tmp/w407a` 兩個沙盒、平行 runner `/tmp/prun.mjs --budget 150`、
   已知偽紅 `test-base-blob-git-errors`（本機 git 2.34.1 訊息不同，環境性）；`test-evolve-iid-regression`（1000 局）單支超過工具時限
   ⇒ 拆 10 段 `S0/S1` 平行跑，全部 1000 seeds 過才算數，**不可以跳過還宣稱全綠**。
5. **子代理（審查者）不可以在沙盒裡跑 `scripts/run-tests.mjs`** —— 它會在沙盒內建 worktree（實例：`/tmp/w407/E:\sb`），
   污染 index／留下 index.lock。派審查時要明講「只可在第二沙盒做突變並還原」。
   審查者分級（站長 2026-09-21）：**重大修改**（引擎判定、勝負、獎賞）派 fable 5.1；**小事**（純前端收斂、可用 Playwright＋突變驗證的）不派，節約 token。

---

## Rule 67（2026-09-23）：部署 bat 的真相 —— 只有 `update-tournament.bat` 會同步 GitHub

- `update-admin-full.bat` **沒有任何 git 指令**：它只把站長電腦上 repo **現有**的 `admin.html`＋`server_admin_patch.js` scp 上 VM。
  AI push 之後站長跑它，上傳的是**舊檔**（admin v1.77 事故：站長跑了 bat 卻看不到按鈕，本機 repo 還停在上一版）。
- `update-tournament.bat` 會先 `git fetch origin`＋`git reset --hard origin/main`，再上傳 server patch＋admin.html＋引擎 bundle。
- ⇒ **站長裁定（2026-09-23）**：以後 admin-only／server-only 的版本也一律請他跑 `update-tournament.bat`；
  玩家前端（src/、static/）有改才另外加 `redeploy-oracle.bat`。回報部署步驟時**不再寫 update-admin-full.bat**。
- 站長回報「看不到新功能」時，先查 mount repo 的 `git log -1 HEAD` vs `git ls-remote origin main`、
  本機 `oracle-admin/admin.html` 的 `<title>` 版本、server patch 是否含本版哨兵 —— **查清楚再下結論**。
- 給部署步驟前先 grep bat 內容確認它做什麼，不可憑記憶描述 bat 行為。

---

## Rule 68（2026-09-23）：動 `server_admin_patch.js` **錦標賽區塊**的完整流程（28 把鎖）

錦標賽區塊＝`TAIL_ANCHOR`（第一支 `app.get('/api/tournament`）到檔尾；另有 `TEV_ANCHOR`（`const TEVENTS = …`）起算的第二把指紋。
全站 **28 把區塊鎖**（18 支守衛的 tail sha／tev sha／tev 長度字面值）＋一條 revert-chain（`scripts/lib/tourn-revert-v6291 → 6292 → 6365 → 6381 → 6384 → v150`）。

1. **先問能不能放在 `TAIL_ANCHOR` 之前**（v6.282 好友區塊先例）—— 放在前面就一把鎖都不動。
2. 純新增一律框 `// >>> vNNN-tag` … `// <<< vNNN-tag\n`；**收尾哨兵後面不可以多一個空行**（剝除後會多出空行 ⇒ test-v6303 H3 逐位元比對紅）。
3. 既有行的行內改動：寫 `scripts/lib/sap-revert-admin-vNNN.mjs`（`[本版, 前版]` pairs，命中 ≠ 1 就 throw），接進 test-v6303 H3 的還原鏈**最前面**（Rule 54 由新到舊）。
4. 新增 `scripts/lib/tourn-revert-vNNN.mjs`：剝本版哨兵＋套 sap pairs（**直接 import sap 那一份，不抄第二份**，Rule 38）；
   re-export 鏈上的常數與函式；⚠ `revertToV6292`／`revertToV6291` **必須先還原本版再呼叫舊的**（直接 re-export 會讓 test-v6381 C3 紅）；
   提供 `revertToV6365`（test-v6379 的豁免檢查要求檔內出現 `revertV6365(` 等字樣）。
5. 五支消費者（test-v6276／6291／6292／6303／6381）改 import 新 lib，並以別名 `const revertV6384 = (b) => _rv6384(revertVNNN(b))` 接上；
   test-v6292 的 meta 斷言（import 路徑）、test-v6379 D3（上一版指紋列入 OLD_VALUES、LIB_DECL 加新 lib、size+1）同步改。
6. 用腳本把 18 支守衛的三個字面值換成新值；新守衛加 D 組：現行＝新值／revert 後逐位元回上一版／自驗非恆真／上一版舊值零殘留／五支消費者都串上。
7. ⚠⚠ **每改一次錦標賽區塊就要重釘一次** ⇒ 所有伺服器端改動（含審查者建議）**全部做完才重釘**。
8. 其他地雷：
   - `TCHAMPS`／`TARCHIVE` 在 create 端點**之後**才 `const` 宣告 —— handler 執行期讀沒問題，**註冊當下不可讀**（TDZ）。
   - test-v6110：server patch 不可出現「官方賽」（註解、regex 字面都算）。
   - anti-pattern-lint V：`canApplyEffectToTarget` 的 attack-effect／ability-effect 呼叫必須表態 `counterPlacement` ⇒ 包裝函式把它做成**必填**參數。
   - admin.html 的 `api()` 對非 2xx 會把**整包 body 當字串**丟進 alert ⇒ 409／4xx 只回 `{ error }`。
   - VM 是 UTC ⇒ 台北時間一律固定 `+480 分`＋`getUTC*`，不可用本地時間。
   - `_id: 'evt_' + Date.now().toString(36)` 同毫秒會撞 ⇒ 連建多筆要加序號後綴；**不可以用「等時鐘前進」的迴圈**（守衛凍結 `Date.now` 會無限迴圈）。
9. 動到錦標賽區塊的版本，**一開始就告訴站長預估時間**（重釘＋全套 766 支約 1～2 小時）。

---

## Rule 69（2026-09-23）：engine.ts 改動的配套與「不受對手特性效果影響」的唯一判準（v6.427）

- ~~engine-strip 還原器~~：**2026-10-01 起不再需要**（Rule 54 退休說明）。改 engine.ts 只要補該版自己的行為守衛；
  若碰到 test-v6361／test-v6369 釘的區段，才更新 `engine-strip-v6419／v6421`。
- 化隱／光之翼（「不會受到對手的…特性的效果的影響」）只問 defense.ts 的 `isImmuneToOppAbilityEffect`／`oppAbilityEffectBlockReason`
  （底層 `canApplyEffectToTarget(kind='ability-effect')`），**禁止再寫死 `'光之翼'`**；擋下的 log 走 `blockedRetaliationNames`／`blockedRetaliationLog` 一份。
- `source='ability'` 的效果昏厥（耿鬼ex｜死亡宣告）也要問中央判準（legacy 表只登記化隱）。
- 只作用在持有者自己那一側的受傷觸發（火箭隊的瓦斯彈｜警備濁霧）**不受攻擊方豁免 gate**。
- ⚠ 卡片事實會分散在多個欄位：陳舊的頭蓋化石｜頭蓋尖刺在 `static/cards` 是 `abilities[0]`、label「特性」 ——
  舊註解「化石無 abilities／非特性」已過期。下「不是特性／卡面沒有」這種否定結論之前，**整包 dump 該卡所有欄位**。
- 守衛要同時覆蓋 **engine 主管線**（無 picker 的招式，例：怨影娃娃｜垂吊）與 **effects resolver 路徑**（有 picker 的招式，例：詛咒娃娃｜玩偶捕捉）——只測一條，另一條的突變會存活。
- 舊守衛的斷言本身就是 bug 時（test-burst-spine 期望化隱被炸裂針放 +60）⇒ Rule 40：保留意圖（中央 helper 路徑會觸發），改測試情境（熔岩洞消除化隱）＋補一條新規則的斷言，不是刪掉。

---

## Rule 70（2026-09-23）：使用者 Linux VM（device_bash）沙盒的事實（補 Rule 66）

- **`/tmp` 會被清空**（VM 重啟）⇒ 沙盒可能整個消失。重建：`git archive <BASE> | tar -x -C /tmp/wNNN`、`node_modules` symlink 到 mount、
  下載**同版本** `@esbuild/linux-x64` 到 `/tmp/ebx`、`git init`＋`objects/info/alternates` 指 mount objects＋`update-ref`＋`read-tree HEAD`。
- **只有 2 核** ⇒ 兩根沙盒就好（開 4 根更慢）。**device_bash 呼叫結束時背景程序會被殺**（`setsid nohup` 也一樣）⇒ 每批 `timeout 178`＋`--budget 150` 前景跑。
- 慢測試單跑：test-v6375／v6376 各約 50 秒、test-evolve-iid-regression 約 170 秒（可單跑，不必分段）；v62xx 段每支 60～150 秒。
- 沙盒環境偽紅（逐一單跑確認後才可跳過並在回報寫明）：`test-base-blob-git-errors`（git 版本）、**`test-v6394-tsc-clean`**（mount 的 node_modules 只有 win32 rollup ⇒ `svelte-kit sync` 失敗；CI 綠）。
- 被 SIGKILL 的 test-v6378 會留下 `scripts/.v6378-tmp-*.mjs` ⇒ 汙染 test-v6379 D3（舊指紋殘留假紅）；根目錄 `write_v2306.cjs` 也是殘檔 —— 一律刪掉再跑。
- commit 清單用 `git diff --name-only --diff-filter=d HEAD`（排除已刪檔）並排除 `oracle-admin/check-health.bat`（行尾假差異）。
- mount repo 的 `git diff --name-only HEAD` 會列一大堆假差異（index 不可信）⇒ 不可據此判斷工作樹狀態。

---

## Rule 71（2026-09-28 訂；2026-09-29 改回 leon-pc 主力、AI 可代做 git 同步）：兩台電腦（leon-pc／wilson-pc）與換機交接的事實

- 站長命名：**leon-pc**（Windows 主機名 `leon-nb-hp`；2026-09 當機、2026-09-29 修好）與 **wilson-pc**。
  **2026-09-29 起改回由 leon-pc 維護（主力），wilson-pc 留作備援。** 再換機時照本條第 4 點與「換機核對」重新核對一次。
- 兩台的 repo 都在 `E:\ptcg-tw-sim`，GitHub remote 都是 `https://github.com/suenz001/ptcg-tw-sim.git`。
  - wilson-pc：全新 clone，remote **不內嵌 token**，push 走 Windows 憑證管理員（`credential.helper=manager`）。
  - leon-pc：2026-09-29 檢查時 remote 網址**內嵌 token**、使用者層 `~/.gitconfig` 另設 `credential.helper=store`（明碼 `~/.git-credentials`）。
    同日經站長同意由 AI 清掉：remote 改成無 token 網址、移除 `store` helper、刪掉 `.git-credentials`（只有 github 一行）⇒ 現在與 wilson-pc 相同走憑證管理員；
    舊 token 由站長自己到 GitHub rotate。任何時候**不讀、不顯示 token**（回報 remote 一律遮成 `https://***@github.com/...`）。
  - leon-pc 修好時落後 GitHub 17 個 commit（本機 `ed1b2ad3` vs `e0e4902e`），無分岔、追蹤檔無修改 ⇒ 2026-09-29 已 `git pull --ff-only` 追上。
- **git 寫入（2026-09-29 站長改規則）**：站長同意後，AI 可以在站長電腦上**代做 git 同步與 push**（`pull --ff-only`、fetch bundle、`merge --ff-only`、`push origin main`）。
  仍然禁止：`push --force`／`reset --hard`／`git add -A`／改寫歷史／動站長未 commit 的檔；merge 不是 fast-forward 就停下來回報。
  push 前必 `git ls-remote origin main` 確認遠端還在 BASE。第一次 push 若憑證管理員跳登入視窗，要先告訴站長去點。交接流程：
  1. 雲端 clone 做好 commit（parent 寫死上一版 sha）→ `git bundle create ... <BASE>..main`；
  2. `SendUserFile` 取 file_uuid → `device_commit_files` 放到 `E:\ptcg-tw-sim\_transfer\`；
  3. （AI 代做或站長在 cmd 貼）三行：`git fetch _transfer\xxx.bundle main:refs/remotes/bundle/main`、`git merge --ff-only bundle/main`、`git push origin main`。
     ⚠ bundle 需要站長本機已有 BASE ⇒ 本機落後 GitHub 時先 `git pull --ff-only` 再 fetch bundle。
  4. 推之前先 `git ls-remote origin main` 確認遠端還在 BASE（站長可能正在跑 bat）。
- **不在 git 裡、但部署必需**的檔：`oracle-admin/redeploy-oracle.bat`、`oracle-admin/oracle_admin_update.sh`（update-tournament.bat 會 scp 它上 VM）。
  leon-pc 本來就有原檔（2026-09-29 核對：redeploy-oracle.bat sha256 `fbe3f17f…`、oracle_admin_update.sh `0300f315…`）；
  其他電腦要從備份 `H:\我的雲端硬碟\遊戲開發\ptcg-tw-sim\oracle-admin` 補，補完拿 `sha256sum` 與 VM 上那一份比對指紋一致才算數。
  SSH 金鑰兩台都在 `D:\ai\ssh-key-2026-02-11.key`（**不在 repo**；兩支 bat 都 `cd /d D:\ai` 後使用）。
  `firebase-admin-key.json` 只在 VM `/opt/ptcg/api/`，本機那份被 .gitignore 擋住、部署用不到。
- 換機核對（唯讀）：`git log -1`／`git ls-remote origin main`／GitHub compare 算落後數、`git status -uno` 追蹤檔修改、remote 是否內嵌 token（遮住）、
  `credential.helper` 各層設定、上述兩支部署檔與金鑰是否存在。
- 部署：`E:\ptcg-tw-sim\oracle-admin\` 依序 `update-tournament.bat` → `redeploy-oracle.bat`（Rule 67；由站長自己跑，**AI 絕不代跑**——這條沒有因為 git 代做而放寬）。
- 查 CI：雲端 proxy 擋 GitHub API（403）⇒ 在站長電腦上 `curl -s https://api.github.com/repos/suenz001/ptcg-tw-sim/actions/runs?per_page=4`，
  只看 build 與 deploy 的 `conclusion`；測試站／正式站版本用 curl 抓頁面 grep `ver-badge">v`。
- 站長在 cmd 下指令的坑：`dir /s` 掃雲端硬碟會卡住、`robocopy` 大量輸出會卡住 ⇒ 給**非遞迴**的 `dir`、要整個 repo 就 `git clone`。
- 隱私：`D:\ai` 有憑證檔（.p12／.pfx）與銀行帳單 —— 列目錄時只看需要的檔名，不讀、不回報內容。

---

## Rule 72（2026-09-28）：玩家層級招式冷卻 × 借招，判準只有一份；applyAction 不可改到傳入的舊 state（v6.435／v6.437）

- 卡面「在上個自己的回合，若**自己的寶可夢**使出了『X』，則無法使用這個招式」＝**玩家層級**（天仙石、渾沌匍匐）。
  判準唯一一份在 leaf `src/lib/game/player-attack-cooldown.ts` 的 `isPlayerLevelAttackOnCooldown`（engine ATTACK handler／getAvailableAttacks／
  `copy-attack.ts` 借招候選 `enumerateCopyAttacks`／`copyAttackCandidates` 共用）。copy-attack.ts 的 runtime import 只能是 leaf（import engine 會成環 ⇒ TDZ）。
- 站長裁定（2026-09-28）：
  1. 「夢幻ex｜基因駭入不能借冷卻中的天仙石」—— 套用到 H/I/J **所有**借招卡（揮指／欺詐／試著模仿／技能大盜／高傲指令／耀閃挑戰…），不可以只修一張；
     借不到時 log 走 `copyAttackCooldownNote` 一份。
  2. 借來用的**不蓋章**（官方 PTCG_RULES.md L2002～2005：借天仙石後下個回合仙子伊布ex 仍可用）。
  3. 「夢幻ex 透過『記憶螺旋』使出天仙石後，下個自己的回合自己的仙子伊布ex 也不能用天仙石」—— 記憶螺旋是**使出**，會蓋章（守衛 test-v6437-attack-keep R4）。
- **引擎是純函式**：`applyAction(state, …)` 不可以改到傳進來的 state（AI 試打、樂觀更新、回放都依賴這條）。
  - FINISH_SETUP 用 `slice` 取獎賞，不可 `splice` 原陣列（v6.435）。
  - 發動特性時 engine `USE_ABILITY` 與 effects `resolve-play-ability-prompt` 先把**發動的那一隻換成新物件**再交給特性函式（v6.437 detach）——
    特性函式就地改「自己那隻實體」只會落在新 state；**不要逐張卡改**，也**不要**在特性函式裡就地改 state 的其他部分。
  - 守衛 `test-v6437-no-input-mutation`（A1 AI 對 AI 每一步 JSON 比對、B1 全卡池 H/I/J 特性逐一發動、C1 喵喵ex 登場特性）；新增特性若讓它紅，照它修。

---

## Rule 73（2026-09-28）：AI 對戰強化的量測紀律與「動作否決」守則（v6.434～v6.437）

- 只做**結構上對戰無關**的改動；離線評估**只能否決不能認可**（看對手池矩陣**最低格**，不看平均）；不從小樣本下結論；
  分清「決策／預組／卡池」問題；不做加權總和、多層前瞻、RL；AI 不讀對手手牌、牌庫順序、蓋著的獎賞；玩家端有改動就 bump 版本。
- 量測：`eval-ai-pool.mjs --seeds 50 --save/--compare`（**每一版在上一版的 worktree 重跑自身基準**，基準檔 `docs/ai-eval/pool-baseline-vNNNN.json`）、
  `eval-ai-selfplay.mjs 400`、`diag-ai-gust.mjs`、`diag-ai-retreat.mjs`。**量測期間不可改 src** —— 要改就先 kill 舊量測再重跑
  （`pgrep -f '^node scripts/eval-ai'` 要錨定開頭，否則會殺到自己的 shell）。
- 「AI 不做某動作」類（gust 保留、`actionWeakensAttackThisTurn`）的必備正對照 —— **動作本身就擊倒／取獎／進化的不可以被擋**：
  咒詛炸彈（特性擊倒）、神奇糖果（進化後才打得出）、純抽牌特性（評估雜訊）。fable 審查 v6.437 三個必須修就是這三類。
- plan 與 selector 必須讀同一份（`plannedGustTarget`）：擲幣招／隨機結果下「規劃的目標」和「picker 選的目標」各算一次會不一致；
  跨回合的規劃要過期（守衛 P6）。模擬中（`isInSimResolve`）不可再遞迴規劃。
- 評估用配對 seed（同一個亂數種子比較「做／不做」），快取 key 用 `turn|log.length`（WeakMap，不跨局）。
- 守衛與突變：
  - 比對 pendingSelection 一律比 **effectKey**（天仙石回手的 key 是 `sylveon-skystone-bounce`，比中文字面是安慰劑）。
  - 否定型前提盤面要先斷言成立（例：「戰鬥位打不倒」的盤面，傷害要真的不夠；V9 第一版就是前提不成立的恆綠）。
  - 突變 runner：**工具鏈錯誤（語法錯、esbuild 失敗）不算殺**。
  - HEAD-FAIL 還原腳本動檔前**先整檔備份**（曾把 ai-gust.ts 截成空檔）。
- 全套 `npm test` 在 CPU 競爭下 `test-evolve-iid-regression` 會 exit 124 ⇒ 單獨重跑確認，不是守衛壞。

---

## Rule 74（2026-09-30）：選擇視窗（picker）統一化的規格與踩坑（v6.448～v6.455）

- 規格一律只寫在兩個哨兵區塊裡，不在各視窗 class 上各寫一份：
  - 桌機 `/* >>> v6449-picker-shell */`（尺寸 token `--pk-s/m/l` = 480／760／960、卡圖 `--pk-card` 96、85dvh 視窗內捲、按鈕列黏底、次要在左主要在右）；
  - 手機直式 `/* >>> v6450-picker-sheet */`（在最後一個 `@media (max-width: 600px) and (orientation: portrait)` 區塊尾端：底部 sheet 100vw／85dvh、一列 4／3／5、按鈕等寬 ≥44px）。
  - **不可以新增 `@media`**（整頁媒體查詢數量被守衛釘住）；新版桌墊主題寫在 `v6441-blue-css` 第 13 節，選擇器**拆開寫、不用 `:is()`**（test-v6441 的範圍檢查以逗號切）。
- Svelte scoped CSS 特異度坑：`.btn-act.secondary` 是 (0,3,0)，單一 class 覆寫會輸 ⇒ 寫 `.btn-act.secondary.pre-attack-cancel`。
  flex 的「彈簧」`::before` 會先吃光剩餘空間，`margin-right:auto` 是死宣告 ⇒ 用 `:has(> .x)::before{order:-2}` 把彈簧排到想要的位置。
- 負 margin 會把內容區縮小（按鈕列蓋到說明文字）⇒ 用 `:has(> .sel-footer){padding-bottom:0}`；flex-basis 0 的等寬按鈕，框線 1px 不會均分 ⇒ 主按鈕補透明 1px 框線。
- **版面類判準一律用 Playwright 實際量測**（位置、寬度、間距、pointer-events），字串判準只當輔助；fable 複審抓到的三個缺口（間距是死宣告、拖開透明被蓋、max-height 是 content-box）字串守衛全部守不到。
- 捲動規則（站長 2026-09-30）：**滑鼠停在卡片區滾動只捲卡片，移到卡片區外面才捲得動整個視窗** ⇒ 所有清單走群組規則
  （`.scroll-list, .sel-grid, … { overscroll-behavior:contain; max-height:var(--scroll-list-max) }`），要調高度只改 `--scroll-list-max`。守衛 test-v6457 D4。
- 環境：雲端要跑 PW 守衛設 `PW_EXECUTABLE=/opt/pw-browsers/chromium-1194/chrome-linux/chrome`；此時 test-v6297／v6303／v6304（與 v6370 A5）在 v6.447 原版就紅（瀏覽器版本差），不是改壞；
  沒設時這些守衛 ENV-SKIP（CI 的 headless-shell 照跑）。test-v6441 的 LATER 清單用 `/tmp/pw/regen_later.py` 重產（錨點延長到唯一、藍桌墊哨兵內略過）。

## Rule 75（2026-09-30）：「若希望，選擇 N 個能量…。這個情況下，〔追加效果〕」門檻只有一份（v6.456／v6.457）

- 門檻由卡片 spec 宣告 `PreDiscardSpec.optInThreshold`，實際值一律 `preDiscardOptInThreshold(spec, 這次出招者可付單位)` = min(N, 可付)。
  **引擎（regPre／regPost）、畫面（`_computeExactRequired`）、AI（自動付款）三端都呼叫這一支**；畫面不可以認招式名、不可以寫死 3。
- 可付單位算「這一次實際出招的寶可夢」（借招時＝借用者），用 `getEnergyDiscardUnits`（能量單位，不是張數）。
- 官方：身上不足 N 個時放回全部也算「這個情況下」（PTCG_RULES §17.25.F；狐大盜借激流水泵 2 能量 ⇒ 放回 2、備戰 120）。
- **站長裁定（2026-09-30）：身上 0 個能量 ⇒ 門檻 0，不用放回也照打追加效果，維持這樣**。判例＝呆呆王「耀閃挑戰」借巨金怪「金屬之錘」的官方 QA
  （付出與效果是獨立事件，0 個鋼能量也 +150；v4.46／v5.992 optInPay）。守衛 test-v6456 B4（突變「門檻至少 1」會紅）。
- 與 v5.992 `optInPay`（付得出多少付多少、效果全額）是**兩型**：optInPay＝加傷／狀態型；optInThreshold＝「這個情況下」全有或全無型。新卡先分型再選管線。
- 守衛教訓：只驗中央函式值是安慰劑（fable 抓到）——必須驗**消費點**（三端都呼叫、結果一致）＋ AI 行為（用單位不用張數、最小組合），並逐一突變確認會紅。

## Rule 76（2026-09-30）：非對戰頁的彈出視窗一律 `use:pageScrollLock`（v6.457／v6.458）

- 手機（觸控）上彈出視窗開著時，後面的整頁不可以被手指捲動：遮罩元素掛 `use:pageScrollLock`（`src/lib/page-scroll-lock.ts`）。
  body 改 fixed＋top 負捲動量、**引用計數**（視窗上再疊放大圖）、解鎖捲回原位；只在 `(hover: none) and (pointer: coarse)` 鎖。
- 桌機（v6.458 站長裁定「**外面才捲整頁**」）：不鎖 body，改由同一個 action 掛 wheel 攔截——滑鼠在視窗**裡面**只捲裡面捲得動的東西，
  全都捲不動（內容不夠長／已到底）就擋掉，**絕不**捲到後面；在**外面**（遮罩本身、或標 `data-scroll-outside` 的透明背景鈕）照捲整頁；Ctrl＋滾輪不擋。
  判準唯一一份＝`shouldBlockWheel`。遮罩裡另有「點了會關」的透明背景元素時，一定要標 `data-scroll-outside`（例：牌組編輯戰績視窗 `.ds-backdrop`）。
  可捲的視窗內容區仍加 `overscroll-behavior: contain`。守衛 test-v6458（D1～D7，突變：永不擋／不認 outside／裡面一律擋／觸控也掛 全紅）。
- 新增任何全畫面遮罩（首頁／卡牌資料庫／牌組編輯／牌組公布欄）都要掛；**禁止各頁自己改 body.style.position、自己攔 wheel**。守衛 test-v6457（列舉遮罩 S2、S4、行為 D1～D3）。
- 對戰頁手機直式另有 `body.mp-locked`（整個對戰畫面鎖死），不要混用。

---

## Rule 77（2026-10-01）：瘦身計畫的站長裁定與目前狀態

- **engine.ts 整檔位元組釘退休**（C2，見 Rule 54 開頭）：改 engine.ts 不用再寫 engine-strip 還原器。
- **最久的測試不分快慢兩條**（A5）：每次都跑完整版；平行工具 `scripts/run-tests.mjs` 約 10 分鐘。
- **`npm test` 不改**：平行工具與 `npm test` 字串並存（132 支守衛檢查自己在 `scripts.test` 裡）。
- **雜檔退出版控**（E2）：根目錄 `music/`、`deck_picture/`、一次性 `*.cjs` 等改 gitignore；leon-pc 原檔仍在，另有備份 `E:\ptcg-tw-sim-local\retired-20261001\`。
- **`__m6a/` 工作資料夾已搬到 `E:\ptcg-tw-sim-local\__m6a\`**（13,541 檔）。repo 內註解與舊 skill 提到的 `__m6a/…` 一律指這個新位置；
  需要暫存檔時放 `E:\ptcg-tw-sim-local\`，**不要**在 repo 裡重建 `__m6a/`。`scripts/run-tests.mjs` 的舊耗時紀錄只是備援，找不到不影響。
- **`firebase-admin-key.json` 搬到 `D:\ai\`**：日常部署不需要它（伺服器讀 VM 上 `/opt/ptcg/api/` 那一份）；只有第一次架設 VM 的 `oracle_admin_install.sh` 要它放在同一個資料夾。
- **git 倉庫**：2026-10-01 在 leon-pc 刪 tmp_obj 殘檔＋`git gc`，`.git` 約 670MB → 64MB。之後若又累積（`git count-objects -vH` 的 garbage／loose 很多），在沒有推送的空檔再跑一次。
- Windows Defender 已排除 `E:\ptcg-tw-sim`（站長自己設定）。

## Rule 78（2026-10-01）：網站速度的站長裁定與三項架構（v6.462～v6.464）

- **站長裁定（不要再提案）**：①長輪詢（admin 📡 旗標）維持關閉——站長以前測過沒用、甚至更慢；②**不改 VM 的 nginx、也不改 Cloudflare 規則**來做效能（太麻煩）。
  ⇒ 效能改善只能從前端程式、build 後處理、伺服器程式（server_admin_patch.js）與獨立的靜態 repo 下手。
- **量測事實**：台灣 HiNet 到 www.ptcg-tw-sim.com 走 Cloudflare SJC，每個請求約 0.3～0.43 秒（即使 CF HIT）；node 內處理 0.2ms ⇒ 瓶頸是**請求次數與序列等待**，不是伺服器 CPU。
- **v6.462 SW**：前端用 `?v=${VERSION}` 抓的資料檔（`/cards/*.json`、`/card-set-map.json`、`/changelog.html`、`/ai-playbooks/*.json`）**不在 install 預快取**，
  改執行期 cache-first（`VERSIONED_DATA` ＋ 必須有 `v` 參數）。Cache API match 預設連 query 比，無 query 的預快取永遠不會命中。新增帶 `?v=` 的資料檔要加進 `VERSIONED_DATA`。守衛 test-v6462。
- **v6.463 route-preload**：`package.json` build 在 seo-prerender-meta 之後跑 `scripts/route-preload.mjs`，替 tournament／cards／decks／deck-posts／friends.html 補該頁的 modulepreload。
  **不碰 index.html／404.html**（可能是 fallback）、**不預載 CSS**（量到會重複下載）、冪等、不丟例外。新增 ssr=false 的頁面要加進 `ROUTE_HTML`。守衛 test-v6463。
- **v6.464 卡圖縮圖**：縮圖放在**獨立 repo `suenz001/ptcg-tw-sim-img`（GitHub Pages）**，`w450/<tw|hk 檔名>.webp`（450px、WebP q80，平均約 53KB；官方 PNG 平均 427KB）。
  - **不放 Oracle 主機**：走 CF SJC 慢（約 0.43 秒），且會跟對戰 API 搶隧道；GitHub Pages 經 Fastly 新加坡命中約 0.07 秒。
  - 判準唯一一份：`src/lib/cards/thumb.ts`（`cardThumb`／`isCardThumb`／`THUMB_PATTERN`）＝ `scripts/gen-card-thumbs.py` 的 `THUMB_RE`（守衛逐字比對）。
  - **小尺寸 `<img>` 一律 `src={cardThumb(X)} use:retryImg={X}`**（X＝官方網址）；`img-retry.ts` 遇縮圖失敗 **0 延遲**改官方原圖。少了 `use:retryImg` 就沒有退路（新卡沒縮圖會破圖）。
  - **放大檢視（zoom-img／lightbox／detailImg／pv-img）與卡片 SEO 頁 `/card/[id]` 用官方原圖**；手機場地背景（background-image，沒有退路）也維持官方原圖。
  - **補新卡包後**跑 `python scripts\gen-card-thumbs.py --out E:\ptcg-tw-sim-img`（冪等，只抓缺的），再到 `E:\ptcg-tw-sim-img` commit＋push。沒跑不會壞，只是新卡走官方原圖。⭐ 2026-11-22 起由 AI 自己做（見 Rule 93）。
  - 改對戰頁／資料庫頁的 `<img>` 時：test-v6441／v6293／v6439 會用 `scripts/lib/revert-v6464-thumbs.mjs` 先還原本版改動；那張表是 v6.463 的快照，**之後版本的改動不要加進那張表**，照各守衛原本的 LATER／還原鏈處理。
  - 守衛 test-v6464（轉換規則、產生器／轉換器一致、52 處接線＋掃描器正對照、img-retry 行為、HEAD-FAIL、突變）。
- **評估後刻意不做**：`/match/enter` 回應直接附盤面（要在第二個端點重寫 /state 的遮蔽與身分判定，分歧＝盤面外洩或隱形手牌）；大廳 /event 與 /bracket 並行（只早 0.3 秒、牽動亂序守衛）；AI 模組動態 import（gzip 只省 16KB）。

## Rule 79（2026-10-05）：「效果對、敘述錯」——累加變數的 log 必須跟著來源走（v6.471～v6.473）

- **站長回報（2026-10-03）**：傳說的山頂讓獎賞卡少 1 張，對戰紀錄卻寫「『影藏』啟動」。根因：engine 主傷害 KO 分支把影藏與傳說的山頂加進同一個 `prizeAdjust`，
  log 只看 `prizeAdjust < 0` 就一律寫影藏（兩者疊加時還寫「減少 1 張」、實際少 2 張）；effects 側 `koPrizesAdjusted` 則完全不寫這些修正。
- ⭐ **通則**：多個來源累加到同一個變數，就**不可以**再用單一名稱寫 log。一律做成「{來源名稱, 數值, log}」清單：
  加總由這份清單算、log 由同一份清單印，疊加時再印一行標出處的算式。新增來源只加在清單裡，兩條管線同時生效。
- **KO 獎賞的唯一出口**：`effects.ts` 的 `koDefenderSidePrizeModifiers`（道具逐張／古舊能量／傳說的山頂／影藏）＋ `koPrizeFormulaLog`（🧮 算式行），
  engine 主傷害 KO 分支與 `koPrizesAdjusted` 都呼叫它。log 寫法比照古舊能量（站長指定範本）：「來源（種類）：誰 → 誰獲得的獎賞卡 ±N 張」。
- **「對手拿不到獎賞」（脆弱蛻殼）時**：攻擊方加成（多餘花粉／白蕾雅／巴貝娜與荷蓮娜）的「+N 張」log 一律不印；奇跡之吻照擲（亂數序不變）但寫實際結果；
  古舊能量的「每場 1 次」**不算用掉**（站長裁定：「那是觸發脫殼忍者的特性，而不是觸發古舊能量效果」，v6.473）。
- **寶可夢檢查階段的昏厥不屬於任何回合**（站長裁定）：多餘花粉的寶可夢被中毒／灼傷檢查或揚沙擊倒，不多拿獎賞（v6.473 守衛鎖住）。
- 只改敘述的版本：用新舊兩份引擎跑同一批盤面，**逐案比對張數與旗標相同**（守衛 test-v6471／v6473 的做法：`git archive BASE src` 解到暫存目錄另外打包）。
- 舊守衛連帶影響：用字串計數 log 的守衛要排除算式行（test-v6260）；最小盤面要有 `log: []`；effects.ts 從卡片模組多 import 新符號會被 anti-pattern-lint O 擋 ⇒ 用既有安全 import；
  特性名字面比對會被 test-v6202 20d 擋 ⇒ 走 `hasEffectiveAbilityByInst`。

## Rule 80（2026-10-05）：對外 changelog、量測撤回、雲端推送的三條紀律（v6.469～v6.473）

- **admin（後台）的任何功能更新都不寫進對外 changelog**（站長 2026-10-04：「這些事情不需要讓玩家知道」）。只寫 `docs/changelog-internal.md`；
  若該版仍需 bump，對外只寫中性的內部維護字樣。改寫已出版的條目 ⇒ test-v6264 F1 用 `PUBLIC_REWORDS` 逐字登記（只在 BASE 仍是舊字樣時套用）。
- bump spec 的 `files` 只列 `src/`、`static/`（test-v6272 ⑩ 只比這兩處；列 `oracle-admin/` 會紅）；`prev_sha` 一律完整 40 碼。
- **效能改動要先量「真的省多少」再上**：/cards 全部卡牌遠處卸圖實測只省約 17%（記憶體壓力下 Chromium 本來就會釋放解碼圖），
  卻讓跳回頂端時圖片空白 ⇒ 撤回。量記憶體：本地固定回應模擬快速網路、`Memory.simulatePressureNotification` 後再量、新舊 build 同腳本對照。
- **雲端 clone 推送**：commit 前 `git branch --show-current`（detached HEAD 上 amend、再從 main 打 bundle ⇒ 推上去的是舊 commit）；
  bundle 後 `git bundle list-heads` 核對 sha；已推送的 commit 不 amend，另補一顆。
- ~~重大修正每版送 Fable 5.1 獨立審查；小事不送~~ ⇒ **已由 Rule 82 取代：每一版都送審**（站長 2026-10-11）。
- 給站長在 VM 跑的指令必須是可直接貼進 bash 的一行；VM 沒有 mongosh ⇒ 查 Mongo 用 `cd /opt/ptcg/api && node -e '…require("mongodb")…'`（URI 從 `.env` 取）。

## Rule 81（2026-10-10）：有疑問先找判例，找到判例才動手（v6.519～v6.523）

站長逐字：「請你記住，有疑問時務必先尋找判例確認」。

- **凡是牽涉卡牌規則／效果判定的疑問**（某個效果該不該生效、怎麼處理、誰選、順序、昏厥與獎賞、指示物去向、可不可以選 0……），
  **動手改行為之前一定先查判例**，依序：
  1. repo 的 `PTCG RULES/PTCG_RULES.md`（站內整理，行號可直接引用）；
  2. 台灣官方 Q&A 資料庫 `https://asia.pokemon-card.com/tw/rules/search/?pageNo=N&regulation=1`（標準賽制全部條目；
     PTCG_RULES.md 收到 2026-04-28，之後的新判例只在這裡；用 WebFetch／WebSearch 查，關鍵字用卡名或特性名）；
  3. 找「同型」判例：同一句卡面措辭（例：「對手的戰鬥寶可夢使用的招式的傷害 -N」）、同一機制（改放傷害指示物、受到招式的傷害而昏厥、防止昏厥）。
- **找到判例 ⇒ 照判例做，註解逐字引用**（Q 與 A 都抄，附出處：擴充包名或 PTCG_RULES 行號）。
- **找不到判例 ⇒ 不可以憑推理改既有行為**：維持原狀，把問題與自己的推論列給站長裁定（例：挑戰角擊／媚惑引誘沒有判例 ⇒ 維持原判準）。
  依「同一句卡面措辭」類推的延伸，必須在 changelog-internal 與回報裡明講「這是類推，不是直接判例」。
- **反例（v6.523 第一稿）**：腎上腺腦力選到化隱的寶可夢，舊 log 寫「已回復來源傷害」卻沒放回 ⇒ 我推論成「指示物憑空消失＝bug」改成放回來源。
  官方 Q&A（深淵之瞳）逐字：「可以。但是，這個情況下，因特性『化隱』的效果，斯魔茶不受特性的效果影響，因此移除選擇的傷害指示物後，即結束處理。」
  ⇒ 原本行為才是對的，錯的只有 log。站長要求查判例後才撤回。**「看起來像 bug」不是改行為的理由，判例才是。**
- 審查者（Fable／Opus）提出「行為應該改成 X」的建議時，同樣先查判例；審查者的推論不等於判例。
- 程式行為與判例無關的決定（例：狙擊路徑無法暫停 ⇒ 倖存鍛鍊器與防昏厥特性一律先特性）也要在回報裡標明「這是設計決定，沒有判例」，讓站長有機會改。

## Rule 82（2026-10-11）：每一版都要審查，審查結果寫進 changelog-internal（v6.525～v6.527）

站長逐字：「最近的更新是否都有經過審查？因為我發現幾乎每次審查都會發現錯誤，所以一定都要審查」。
（本條取代 Rule 80「小事不送」那一句。）

- **每一版不論大小**（玩家端、admin、伺服器、純守衛）都送 Fable 5.1 獨立審查，流程固定為：
  改動 → 相關守衛＋新守衛（HEAD-FAIL、突變）→ bump → 全套 → **審查** → 修審查發現 → 修完再請**同一位審查者複審** → push → 看 CI。
  中途不停下來問站長；push 完才回報。
- **審查結果一定寫進 `docs/changelog-internal.md` 該版段落**：P1／P2／P3 各列「已修／記錄不修（理由）／回報站長」，複審結論也寫。
  實績：v6.525（P1 幽靈 P2＋四個 P2）、admin v1.83 沒送審→v1.84 補修、v6.526（補審 v6.518～6.521 抓到 F1～F7）、
  v6.527（P2：清單擴張後 engine 迴圈多寫 log）—— **每一次都有東西**。
- 審查提示詞要寫清楚：站長裁定原文、BASE／HEAD sha、「唯讀；要實驗就 `git archive` 到自己的暫存目錄」、要求附實跑證據與 P1/P2/P3 分級、
  要求檢查守衛是否安慰劑。審查者的結論一律自己重現（突變把它說的洞重新打開，守衛要紅）。
- 審查發現的修正若動到 src ⇒ amend 前**重跑 build、tsc、相關守衛，並重跑全套**（全套結果必須對應最後推上去的那顆 commit 的程式碼；
  只改 docs 的 amend 不必重跑）。

## Rule 83（2026-10-11）：擴張「中央清單／中央述詞」時，要審查**所有消費者**，不是只看自己要的那一個（v6.527）

- 實例：把「垃圾洩氣」加進 `ATTACKER_TARGETED_PASSIVE_REDUCE_ABILITIES`，我要的消費點（engine 垃圾洩氣段、effects 備戰段）都對，
  但同一份清單還被 engine 的 PASSIVE_DAMAGE_REDUCE 迴圈拿去「先問免疫、寫 log、continue」⇒ 灰塵山在戰鬥位時
  **沒附道具也寫「無效」、有道具寫兩次**（傷害正確、只有 log 錯）。Fable 審查抓到；順帶發現陳舊的顎之化石自 v6.519 起也重複寫兩行。
  修法：迴圈只替 `PASSIVE_DAMAGE_REDUCE`／`_COND` 裡真的會減傷的特性問免疫。
- ⭐ 動中央清單前：`grep -n 清單名` 列出**每一個**讀它的地方，逐一想「多一個成員，這裡會多做什麼」。
- ⭐ 改到 log 的版本，守衛要**斷言 log 行數**（例：沒附道具 0 行、有道具恰好 1 行、一般攻擊方 0 行），只驗傷害數字抓不到重複 log。
- 共用 resolver（多張卡共用同一個 effectKey）加新行為 ⇒ 用 pending `params` 逐卡宣告（例：`params.immuneIids`），
  沒帶參數的呼叫端行為必須零變化，守衛要有一條「老大的指令等沒帶參數的呼叫端不受影響」的正對照。

## Rule 84（2026-10-11）：特性互換 × 不受特性效果影響（化隱／光之翼），以及「同型推論」的回報方式（v6.519～v6.527）

- 官方 Q&A（深淵之瞳）：鐵掌力士｜大力捕捉器「可以選擇化隱的備戰寶可夢，但不會互換」。
  站長 2026-10-11：挑戰角擊、媚惑引誘「改成跟大力捕捉器一樣」；灰塵山｜垃圾洩氣「也不生效，化隱 光之翼不會受到對手特性影響」。
- **唯一判準**：`src/lib/game/effects/swap-immune.ts`
  - 發動端 `oppBenchSwapTargets(st, actorIdx, pool, extra?)` ⇒ `{ validIids, immuneIids }`（extra＝卡面額外條件，例：剩餘 HP ≤ 90）；
  - resolver 端 `immuneSwapPick(...)`：選到 `params.immuneIids` 裡的 ⇒ 據實 log「X 不受對手特性的效果影響，不會互換」、不互換（媚惑引誘也不混亂）。
  - `immuneIids` 來自 pending 快照，玩家只能送 `selectedIids`，偽造不了。AI（ai.ts opp-bench-choose）與選擇視窗（`selImmuneIids`「🛡 不受影響」）
    都讀 `params.immuneIids`，新卡帶上就自動生效。
  - 禁止再在卡片檔就地寫 `canApplyEffectToTarget(...'ability-effect'...)` 過濾候選（會把可選的寶可夢藏起來）。
- 涵蓋：鐵掌力士｜大力捕捉器、赫普的毛毛角羊｜挑戰角擊、花潔夫人｜媚惑引誘（站長點名）；
  尼多后｜母親的誘引、安瓢蟲｜繁星花紋（**同型推論**：卡面同一句「選擇1隻對手的備戰寶可夢，與戰鬥寶可夢互換」）。
- ⭐ **同型推論的回報方式**：站長沒點名、我依同一句卡面措辭一併改的卡，回報時**逐張列出卡名＋理由，並說「不同意可以改回」**；
  changelog-internal 也寫「同型推論，不是站長點名／不是直接判例」。
- 延後事項：錦標賽盤面遮蔽（預設關閉）開啟時，`pendingSelection.params.preAttackState` 會整包下發 ⇒ 站長：「等開遮蔽再修」。

## Rule 85（2026-10-11）：頁面與守衛的固定配套（v6.525～v6.526 一次踩齊）

改 `src/routes/game/+page.svelte`（或其他大廳頁面）時，以下守衛會因合法改動翻紅，照 Rule 40 處理，**不可放寬判準**：
- `test-v6441`：用 difflib 從前一版頁面產生還原對，加進 LATER 清單（插在 `"\n];\n// ⭐v6.464 起"` 之前）。
- `test-v6296` D1：大廳新區塊要登記。
- `test-v6477`：淺色 CSS 一律 `python3 scripts/gen-lobby-light.py <page>` 產生，貼在 MK 與「手調」之間；色票斷言用 cssColor 正規化。
- `test-v6169`：報告圖（canvas）範圍內禁「位」字（OKWORD 例外除外）——註解也算，改寫成「以 0.1 個百分點為單位取整」這類說法。
- 守衛「抽函式原文實跑」（test-v6197／v6280／v6467／v6217 等）：
  - 新程式引用了 harness 沒有的識別字 ⇒ 用 `typeof X !== 'undefined' && …` 防衛（v6.526 `_startGraceTimer`）；
  - 函式裡用到的狀態要宣告在**函式內**，放模組層會讓抽出來的原文找不到（v6.525 `rawRooms`）。
- `room.ts` 的 Firestore 呼叫數被 test-v6267／v6279 釘住 ⇒ Firestore 版不用的新功能直接回預設值，不要多讀一次。
- 新端點／新哨兵命名先 `grep -rn` 全 repo，避免和既有守衛的關鍵字撞名（v6.525「休閒專用端點／casualApi」撞到既有斷言 ⇒ 改名 `/api/my-room`、`myRoomApi`）。
- 對外 changelog 不得使用第二人稱（「你」）——有守衛會擋；寫「玩家」「開房的人」或省略主詞。
- admin canvas 報告圖守衛：攔截 `fillText` 記 x、y、fillStyle、**measureText 寬度**；用超長牌組名當正對照驗不會超出版面（v1.84 G5）。
- 不得釘死版本號：改用「≥ vX 且 title 與 h1 一致」。

## Rule 86（2026-10-11）：休閒對戰「回到之前的房間」機制（v6.525／server v1.62）

- 休閒房座位只認 Oracle 匿名 uid（瀏覽器 localStorage）；換瀏覽器／清資料 ⇒ uid 換新。房主關頁後 3 分鐘大廳藏房、10 分鐘過舊藏房、伺服器 5 分鐘沒寫入刪 lobby 房。
- 兩個來源（中央 `src/lib/game/casual-reclaim.ts`）：① 同瀏覽器：大廳輪詢的**未過濾**原始列表找自己 uid 的 p1／p2；
  ② 登入玩家：`GET /api/my-room`（email → 房號，回應哨兵 `myRoomApi:1`）＋ `POST /api/my-room/reclaim-seat`（CAS 最多 4 次，把座位綁回現在的 uid）。
- 伺服器端（哨兵 `v162-casual-reclaim`，在 PTCG-FRIENDS-DM-BLOCK-END 之後、錦標賽區塊之前）：只看 p1／p2；觀戰位殘留一律清掉；
  對戰位：lobby 清掉、playing 回 409；`heartbeats` 整個物件覆寫（欄位可能是 null，點路徑會失敗）。
- 前端：用房號加入自己的舊房 ⇒ **先認回座位再 join**（否則坐成幽靈 P2）；開新房時只自動釋放「同瀏覽器、lobby、心跳停超過門檻」的舊房
  （`releasableOldRooms`），email 來源一律不自動釋放；釋放走 `releaseLobbySeat`（交易內檢查仍是 lobby，否則丟 NOT_LOBBY）。

## Rule 87（2026-10-11）：官方 Q&A 比對修正的固定判準（v6.528～v6.532）

- **受傷反擊在招式效果之後判斷**（官方 Q&A：退化光線把布里卡隆退化成胖胖哈力 ⇒ 尖刺盔甲不生效）：
  engine「沒有昏厥」路徑讀 `retalDefCard`（同 iid 但 cardId 換了 ⇒ 現在的卡）。全面把反擊移到效果之後已在 v6.533 完成。
- **「從手牌使出」的免疫**（緊張感／融合為雪／鰭之守護／廣域堡壘）：物品用 `isImmuneToOppTrainer`、支援者用 `isImmuneToOppSupporter`；
  「作為招式的效果」複製支援者（靈怪變化／相仿秀，`runAsCopiedSupporterEffect`）時**不適用** ⇒ 延時旗標要記使出方式（例：霍米加 `'as-attack-effect'`），
  判準只有一份（`homikaPoisonRetreatLocked`，RETREAT／getRetreatCost／getRetreatBlockReason 共用）。
- 選目標型物品：免疫的寶可夢不可以是目標，gate／候選／resolver 走**同一份免疫述詞**（能抽成候選函式的就抽，例 crushHammerCands）；~~沒有其他目標時不能使用（改造之錘 Q&A L1688 類推）~~。
  **2026-12-27 站長改判（v6.771，Rule 101）**：對手只剩免疫目標時**可以使用、但沒有效果**（老大的指令、頂尖捕捉器、改造之錘類）；免疫的寶可夢可以選、選了沒有效果。完全沒有目標時仍不能使用。
  例外：火箭隊的驚嚇炸彈 gate 恆 true 是刻意的（反面會傷自己，效果的一部分永遠可執行），不要照字面去「修」。
  固定目標型（危險光線）gate 不看免疫（站長 2026-08-07），效果擋下並 log；不要改中央 `applyStatusToOppActive` 的 'item-effect'（道具受傷觸發也走那條）。
- 守衛要**同時**守 gate 與效果兩半（v6.532 審查：只守效果 ⇒ gate 的免疫過濾刪掉也全綠）；延時旗標的「合併」（同回合兩種來源）也要一條。
- engine 需要卡檔的 helper：**不要**直接 import 卡檔（anti-pattern-lint O 白名單只准縮）⇒ 經 effects.ts 轉接（例：`isImmuneToOppSupporterFromHand`）或下沉 leaf。
- 監視之眼（站長 2026-10-11＋L3004）：腎上腺腦力／火箭腦力按鈕不能按（`getUsableAbilities`），但特性沒有被消除（冰冷之帳照放）。
- 舊哨兵區塊（例：v6421）內的文字被還原器逐字釘住 ⇒ 註解更正寫在新版自己的哨兵區塊裡。

## Rule 88（2026-10-14）：更新紀錄只給玩家看大標題；與遊戲無關的版本用 hidden 出版（v6.567）

站長逐字：「只要讓大字讓玩家們看就好，小字這些太細節的內容不用給玩家看」「admin的更新，與遊戲內容無關的更新就不用寫在changelog了，請你要記住」。

1. **資料完整、顯示時過濾**：`static/changelog.html`／`changelog-bodies.html`／`changelog-archive.html` 保留大標題＋摘要＋細節（admin v1.87「📋 更新記錄」讀同一份）。
   玩家端：首頁走 `src/lib/changelog-titles.ts` 的 `changelogTitlesOnly`；封存頁靠 CSS（`summary{font-size:0}`、只放大 `summary>b:first-of-type`、`details>:not(summary){display:none}`）。
2. **格式**：每則 summary 必須是 `<span class="ver-badge">vX</span> <b>大標題</b><br>摘要`；大標題**緊接徽章**（句中粗體會被當成標題）；**新寫的**大標題 ≤40 字、不含 `<`（已出版的舊標題有超過 40 字、含巢狀 `<b>` 的，D1 上限 60，首頁要逐位元不變，不要回頭改）。
   `data-internal="1"`＝與遊戲無關的內部版、`data-dup="1"`＝同版第二份舊紀錄 ⇒ 玩家端不顯示。
3. **升版工具在 repo**：`python3 scripts/bump-version.py spec.json`。admin-only／與遊戲內容無關的版本 spec 加 `"hidden": true` ⇒ 三個對外檔都不動。
   ⭐ **hidden 版不寫首頁，但一定要寫進後台「更新紀錄」**（站長 2026-12-25：「不給玩家看的更新紀錄不用寫在正式站的首頁，但還是要寫在admin的紀錄裏面」）：spec 的 title、body 用站長看得懂的白話寫，bump 會自動加進 `admin.html` 的 `CL_ADMIN_ONLY_ENTRIES`，沒填就中止；**只更新伺服器、沒有升前端版號的改版也要寫**（用當時的前端版號、`dup:true`，標題註明 server vX）；守衛 test-v6763 核對內部紀錄的每一版在後台都查得到。
   ⭐ 每一版（含 hidden）bump 都會寫 `static/site-version.txt`（一行版本號），verify-deploy ②③ 改讀它判斷前端部署（不再看 changelog 第一則，否則 hidden 版會誤報「已部署」）。
   手動核對一定要帶 `?_vd=時間戳`（正式站 .txt 有 4 小時快取）；這個檔會被 SW 預快取且 cache-first ⇒ **瀏覽器端程式不可以拿它判斷版本**。
4. **教訓**：v6.567 第一版的守衛全綠，Opus 審查卻抓到封存頁 41 則顯示錯（CSS 讓摘要裡每個 `<b>` 都顯示；11 則句中粗體被當標題）。
   顯示型改動的守衛要**逐則**在真瀏覽器量（不是只量第一則），並斷言資料格式本身（大標題緊接徽章）。
5. ⭐⭐ **「不公開」不等於「不用寫紀錄」（v6.763 事故，站長 2026-12-25 要求寫入鐵律、長期記憶與 skills）**
   - **錯在哪**：AI 把「hidden 版不寫 changelog」理解成只寫 `docs/changelog-internal.md` 就好，後台「更新紀錄」也一起漏寫。結果 v6.567～v6.762 有 27 個 hidden 版、5 次只更新伺服器的改版，站長在後台都查不到。
     站長看不到內部文件，**後台「更新紀錄」才是他查改版的地方**。升版工具只印「public changelog untouched」、沒有守衛核對，所以漏了兩個多月都沒人發現。
   - **每一版要寫哪裡**：

     | 版本 | 首頁（對外三檔） | 後台「更新紀錄」 | docs/changelog-internal.md |
     |---|---|---|---|
     | 玩家要知道的 | 寫 | 自動出現（讀對外三檔） | 寫 |
     | 不給玩家看的（hidden：後台、小秘書、內部維護、站長說不要告訴玩家的） | **不寫** | **要寫** | 寫 |
     | 只更新伺服器、沒有升前端版號 | 不寫 | **要寫**（用當時的前端版號、`dup:true`、標題註明 server vX） | 寫 |

   - **正確做法**：spec 的 `title`、`body` 用站長看得懂的白話寫（改了什麼、對他有什麼影響、要不要他做事），不寫檔名、函式名、IP、路徑、權杖。只更新伺服器的改版不會跑升版工具 ⇒ 自己加進 `CL_ADMIN_ONLY_ENTRIES`。
   - **回報前自查**：跑 `node scripts/test-v6763-admin-changelog.mjs`，並在回報裡告訴站長這一版寫在哪裡。
   - **通則**：站長說「某處不用寫」時，只排除他講的那一處；其他地方照寫，不要自行推廣成「都不用寫」。

## Rule 89（2026-10-14）：伺服器鎖重釘順序與兩條寫入守衛（v6.565～v6.566）

1. 錦標賽區塊（Rule 68）的**所有**伺服器改動——含審查建議、文案——全部做完才重釘 28 把鎖；v6.566 因為邊改邊釘多跑了幾輪全套。
2. `test-v6292 A4`：新的 TROOMS／TMATCH／TREGS… 寫入路徑必須在 `// >>> v6NNN-` 哨兵內，filter 帶 CAS（例 `'gameState.phase': { $ne: 'game-over' }`）。
3. `test-v6244 ⑫`：`$unset` 只准用在 TMATCH；其他集合清欄位用 `$set: { 欄位: null }`。
4. room-oracle 系列 harness（v6265／v6270／v6279／v6310／v6525／v6197）替身伺服器 import ⇒ 新增 import 要逐支補 stub。
5. 順序是 bump → build → **commit** → 全套：test-v6272 ⑩ 用 `git diff <上一版>` 比，新檔沒 commit 就看不到（會紅）；也不要用 `git add -N`（全套沙盒會跳過 i-t-a 檔）。停全套用 `ps -C node -o pid=,args= | awk '$0 ~ /run-tests\.mjs/ {print $1}' | xargs -r kill`（`pkill -f` 會殺到自己的 shell）。
6. 產品事實（不要重推）：錦標賽時限預設雙敗（決賽雙敗＝沒有冠軍，admin 可切獎賞卡判）；推播偏好是帳號層級、以伺服器為準；休閒線上計時用 `gameClockNow`；擲幣 RNG 已用 20 萬次實測公平。

## Rule 90（2026-11-01）：補卡一律以「卡圖」為準，官網 detail 頁的欄位不可盡信（v6.615～v6.616）

站長逐字：「只有h i j標要收 收之前，先確認是不是h i j標！ 這是最基本的」「官方有，站上沒有的卡，只要補h i j表的卡就好，已經退標的卡不用管」「新卡包偵測改成連官方商品清單一起比對。」「我查到的阿球是D標啊、觀光客是D標？都不用收啊」「謝米只差一個字 是官方筆誤不用特別為了它再收」。

1. **官網 detail 頁會出錯，而且錯的方向很固定**：
   - **標記**：舊商品裡的重印，官網標的是「現在還能用的標記」，不是卡上印的。實例：S4a 阿球顯示 I、AS5D 觀光客顯示 J（站長查證是 D）、AC1a 能量再利用顯示 I（卡圖印 A，©2018）、SVI 的訓練家顯示 I／J（卡圖印 G）、基本能量顯示 J（卡圖沒有標記）。官方「標準」篩選（`regulation=1`）用的是同一份資料 ⇒ 也會把這些列進來。
   - **階段**：SVI 超能豔鴕 11317 官網寫「基礎」，卡圖左上角印「1階進化 從飄飄雛進化」（同 v6.076 大力鱷）。
   - **弱點**：SVI 密勒頓 11313 官網寫【火】，卡圖印【鬥】。
   ⇒ **補卡前逐張看卡圖**：左下角標記決定收不收；站上沒有的新卡面再核 HP／屬性／階段與進化來源／招式名稱費用傷害效果／弱點／抵抗／撤退。卡圖網址就是卡片的 `imageUrl`，用 PIL 裁切拼圖後用 Read 看（左下角約 y 0.92～0.98、x 0～0.45）。
   ⭐ **例外（站長 2026-11-07）**：「卡圖對照圖 如果是波導探求者這類擴充包的新卡，就不用比對版本了，避免浪費ai token，一定都是J標不會錯，比較需要比對的是舊卡或是戰術牌組那種混了很多標的卡在一起的才有需要比對」
   ⇒ **全新擴充包（全部都是新卡）不看卡圖核標記**；要看的是**舊卡、重印、戰術牌組這類混了很多標記的商品**（`scripts/new-set/mark-montage.py` 可用 `--only-ids` 只拼要看的那幾張）。新擴充包的其他欄位仍照 `audit-new-set.mjs` 檢查。
2. **收錄範圍**：只收卡圖印 H／I／J 的卡；同名同卡面的重印（約 450 張散在舊商品裡）不另收；舊譯名或附角色名（老大的指令（赤日）、寶可齒輪3.0、基礎【惡】能量…）視為重印不收；只差一個字的官方筆誤不收。
3. **新卡包偵測**（`scripts/refresh-official-set-manifest.mjs`）：讀官方檢索頁的商品清單（代號大小寫不敏感，svhk＝SVHK），未收錄的商品逐張比對重印（**唯一判準** `scripts/lib/official-reprint-match.mjs`：寶可夢比階段／HP／屬性／弱點／抵抗／撤退／招式名稱費用傷害效果／特性；訓練家與能量比名稱與種類；名稱只去空白與【】、**不去括號**）。快照欄位：
   - `products[code]`：`standardCount`、`reprintOf`（官方 id → `{site, name}`）、`newFaces`；
   - `productsNotCollected[code]`：`reason`（**只引用站長原話＋可驗證的實測事實，不可以替站長下結論**）、`ruledAt`、`ruledNewFaces`（裁定只涵蓋當時那幾張，之後多出的新卡面照樣紅）；
   - `printedMarkOverrides[id]`：官網標 H／I／J、卡圖印的不是（`printed`、`verifiedAt`），refresh 原樣保留。
   離線守衛 `test-official-set-completeness` ②③ 檢查這三者。
4. **資料格式地雷**：卡片 `id` 一律是**字串**（前端卡池 `pool.set(c.id)` 用原始 id、查卡一律 `String(cardId)` ⇒ 數字 id 的卡永遠查不到，牌組有它就一直全量重載；v6.616 第一版 M-P 17 張就是數字，守衛因為先 `String()` 再比而沒抓到 ⇒ test-v6616 D6 掃全卡庫型別）。
   寫回卡檔前做空操作自證（各檔縮排不同：MT*／M-P-I／SVI 縮排 2、M-P-J 與 index.json 縮排 1）；card-set-map.json 走文字層追加；manifest 縮排 1＋檔尾換行。
5. **既有守衛會被「補卡」以意想不到的方式弄紅**（v6.616 一次踩到四支）：現查挑 fixture 的守衛會挑到新卡（v6348 靶從 HP≥200 挑到新的萊希拉姆ex 230，扛不住 240）；釘張數的快照（v6232、v6241 ⑨）；「既有逐字等於 BASE」（v6615、v6391 E4b）；整檔位元組釘（v6609 effects.ts）。照 Rule 40 先用本版還原表（`scripts/lib/revert-v6616-svi-mp.mjs` 同時提供 changelog／effects.ts 位元組還原與 index／card-set-map 資料層還原）拿掉本版改動再比，或把前置條件寫對。
6. **跨印刷一致性守衛（test-evolution-chain-integrity F）比官網單一欄位可靠**：它紅了先看卡圖，不要急著加白名單或改資料去配合官網。

## Rule 91（2026-11-02）：手機版避開 iPhone 動態島／瀏海，以及「只給手機」的元素與 ✕ 返回（v6.618）

站長逐字：「手機版，單卡頁的圖片顯示上方部分太多，導致會被iphone動態島擋住(或是被模糊處理)，也沒有X的關閉按鈕返回原本的卡變瀏覽頁面，請參考卡片檢視的頁面的做法」。

1. **安全區只讀 `var(--safe-top／--safe-bottom／--safe-left／--safe-right, 0px)`**（唯一來源 `src/routes/+layout.svelte`，test-v6187）；不可以在頁面或元件寫 `env(safe-area-inset-*)`。app.html 是 `viewport-fit=cover`＋`black-translucent`：玩家從主畫面開啟時內容會延伸到狀態列底下，**任何頁首、貼頂的 fixed／sticky 元素都要自己讓開**（例：`padding-top: calc(16px + var(--safe-top, 0px))`、`top: calc(var(--safe-top, 0px) + 8px)`）。新增頁面時順手檢查頁首。
2. **會改版面的手機規則不可以只靠 `:global(html:not([data-ui-wide]))` 前綴**：`data-ui-wide` 是 layout 掛載後才由 `trackWideAttr` 寫上的 ⇒ 桌機在 hydrate 前會先套到手機規則（v6.618 第一版：桌機頁首先 16px 再跳成 24px，SEO 頁 CLS；審查 P3-1）。正解：
   - 讓位寫在**基底規則**（網頁版 `@media (min-width:1024px)` 本來就覆寫；桌機的 `--safe-top` 是 0）。
   - **只給手機的元素**（✕、手機專用按鈕）在 `onMount` 後依 `matchMedia(WIDE_QUERY)`（`$lib/site-theme`，斷點只有一份）決定要不要渲染；跟它連動的讓位用 `class:xxx={showClose}` 綁同一個狀態。
   - 只改顏色的 `html:not([data-ui-wide])` 規則（v6498 哨兵區塊）不受影響。
3. **「關閉回到上一頁」的判準**（`$lib/cards/card-page.ts`：`cardPagePrevUrl`＋`cardPageBackTarget`）：
   - 上一頁網址：整頁載入（`afterNavigate` 的 `type: 'enter'`、`from` 為 null）用 `document.referrer`；站內用戶端導航用 `nav.from`（`document.referrer` 不會更新）；**popstate 不可以用 `nav.from`**——倒退回本頁時 `from` 是「剛離開、排在後面的那一頁」（v6.618 審查 P2-1：直接進單卡頁 → 點麵包屑到 /cards → 返回 → ✕ ⇒ 被誤判成 `history.back()` 而離開網站）⇒ 用頁面的 `export const snapshot`（capture／restore；kit 在 afterNavigate 之前還原）讓每一筆歷史紀錄記住自己的上一頁。
   - 上一頁是同站目標頁（比對 `${base}/cards`，含 github.io 的 base）且 `history.length > 1` ⇒ `history.back()`（保留卡包、篩選、捲動、視窗狀態）；其餘一律 `goto` 到明確的目標頁（不要猜）。
   - /cards 卡片視窗的 `.modalInner` 會 `stopPropagation` ⇒ 視窗裡的連結是**整頁導航**（kit 攔截不到）⇒ 走 referrer 那條路。
   - ⚠ 正式站的 Referrer-Policy 尚未查證；若是 no-referrer，只會退化成 goto 卡包列表，不會壞。
4. **Playwright 模擬動態島**：Chromium 的 `env()` 永遠是 0 ⇒ 覆寫全站唯一來源。⚠ `addInitScript` 直接 `documentElement.appendChild(style)` 不會生效（v6.618 第一張截圖就沒讓位，差點誤判）⇒ 正確寫法：`document.addEventListener('DOMContentLoaded', () => head.appendChild(<style>html:root{--safe-top:59px !important}</style>))`，**先用 `getComputedStyle(documentElement).getPropertyValue('--safe-top')` 確認是 59px 再截圖**。iPhone 15 動態島：安全區 59px、島體約 top 11px、126×37。
5. **量測地雷**：
   - 網頁版的 SiteTopBar 自己也讀 `--safe-top` ⇒ 比較「有無安全區」時量**相對於 `main`** 的位置，不要量絕對 top。
   - 判斷「✕ 有沒有壓到文字」要用 `Range.selectNodeContents(el).getClientRects()` 取文字框；區塊元素的 rect 含右側讓位的 padding，會誤判。
   - 守衛載入 TS 模組用 esbuild `stdin`（`resolveDir` 指到原目錄），不要在 `src/` 底下寫暫存檔（全套平行跑時別的守衛會掃到）。
6. **測試站（github.io）的 migration／beta 橫幅沒有讓開安全區，而且會蓋在頁面的 fixed ✕ 上** ⇒ 頁首外觀請站長在正式站驗收，回報時要主動提醒。
7. 流程雜項：`scripts/bump-version.py` 會自己把 spec 的 `test` 加進 package.json 測試鏈，**不要再手動加**（v6.618 加了兩次，全套名單出現重複）。

## Rule 92（2026-11-07）：任何改版都不可以加重伺服器負擔、導致玩家 lag（站長：「這是最重要的」）

站長逐字（2026-11-07）：「不管你以後作任何改版，都不可以加重伺服器的負擔，導致玩家lag，這是最重要的」。背景：伺服器目前優化得很好、玩家很少抱怨 lag。
同一立場的舊裁定（2026-10-14）：修法若會增加伺服器負擔就不要做、維持現況也沒關係（例：推播偏好改以伺服器為準之前先問負擔）。

1. **動手前先問「這一版會不會讓伺服器多做事」**：多一支輪詢或提高輪詢頻率、多一次 Firestore 讀取（免費額度每日 5 萬，room.ts 不可多讀，見 test-v6267／v6279）、在熱路徑（/state、/event、/bracket、大廳列表、對戰動作）多一次 Mongo 查詢或全量掃描、回應變大、每個玩家多一個常駐連線——任何一項成立就先評估，**能在前端或 build 階段做的就不要放到伺服器**。
2. **會增加負擔的修法預設不做**；確實必要時，先把「每天多幾次請求／讀取、每次多少位元組、尖峰（19:00～23:00 錦標賽）影響」量出來告訴站長，由他決定。
3. 伺服器端改動優先選「只少做事、輸出逐位元不變」的方向（projection、in-flight 合併、快取），並用新舊兩版同一份假資料實跑證明輸出相同（skill ptcg-server-admin-change 第 8 節）。
4. 送審時要請審查者明確回答「有沒有加重伺服器負擔」，結論寫進 docs/changelog-internal.md。
5. 不要再提案的效能方向（站長已裁定）：長輪詢、改 nginx／Cloudflare 規則（skill ptcg-vm-infra）。

## Rule 93（2026-11-22）：卡圖縮圖由 AI 自己產生並推送（站長授權）

站長逐字（2026-11-22）：「那你就先記錄成鐵律和長期記憶、skills，以後縮圖由你自己處理」。背景：v6.670 補 M-P 15 張後，站長授權 AI 在站長電腦代跑縮圖，一次補齊 184 張（含先前幾批一直沒跑到的新卡）。

1. **每次卡庫新增卡片（補卡、新卡包）推送後，AI 自己把縮圖補齊並推上縮圖 repo**，不再交給站長；回報時說明新增幾張、是否有失敗。
2. **做法**（站長電腦 leon-pc，Windows-MCP PowerShell；工具 60 秒上限 ⇒ 長工作用 `Start-Process cmd.exe /c "… > log 2>&1"` 背景跑再讀 log）：
   - 主工作樹 `E:\ptcg-tw-sim` 有站長未提交的檔案 ⇒ **不可修改、不可 commit**，只能讀；`git fetch` 可以（部署 bat 本來也會做）。
   - 主工作樹的卡表若還沒更新到最新：用 `git show origin/main:<path>` 把 `scripts/gen-card-thumbs.py` 與有新卡的 `static/cards/*.json` 抽到 `E:\ptcg-tw-sim-local\<暫存資料夾>` 再跑（腳本從自己上一層的 `static/cards` 讀卡）；接著用主工作樹的卡表再整個跑一次，把其他缺的也補上（冪等，只抓缺的）。
   - 跑完檢查 log 的「失敗 0」與 `E:\ptcg-tw-sim-img\_failed.txt` 是空的。
   - `E:\ptcg-tw-sim-img`：**具名列檔** `git add --pathspec-from-file=<清單>`（清單由 `git ls-files --others --exclude-standard` 產生、確認全是 `w450/*.webp`），commit 訊息寫張數與來源，push 用背景跑；看 `HEAD -> main` 那一行判斷成功。
   - 推完用 `https://suenz001.github.io/ptcg-tw-sim-img/w450/<檔名>.webp` 抽一張新卡確認回 200。
3. 這條**只涵蓋縮圖 repo**；正式站部署 bat（update-tournament.bat、redeploy-oracle.bat 等）仍一律由站長自己跑，AI 絕不代跑。
4. 現況（2026-11-22 站長告知）：admin「卡圖來源」設定為**官方原圖**，縮圖只當備用方案 ⇒ 補縮圖不影響玩家目前看到的畫面，但仍要保持完整，切回縮圖時新卡才不會缺圖。

## Rule 94（2026-11-26）：卡面寫「這個情況下」＝前面的條件要**真的完成**，沒完成就不能追加效果（v6.672）

站長逐字（2026-11-26，M7 連擊武道熊師｜水流連打）：「這是不一樣的情形，卡片上有特別寫【這個情況下】，就表示要滿足條件，因此沒有完成前面的條件，就不能追加效果，這部分也請你要記錄在鐵律、長期記憶和 skills中」。

1. 卡面「若希望，〔付出／丟棄／放回／給對手看過 X〕。**這個情況下**，〔追加效果〕」⇒ 追加效果**只在玩家實際完成 X 時**才發生；選擇不做、或做不到 ⇒ 沒有追加效果。
   - 例：水流連打（丟 1 個【水】能量 ⇒ 對手備戰各 40）、沼王｜熱血頭擊（給對手看過「吉憲的熱血」⇒ +120）。
2. 這和 Rule 75 的**站長 0 能量裁定**是兩回事：Rule 75 是激流水泵「放回 N 個能量」那一型（官方 §17.25.F：不足 N 個時放回全部也算，0 個時門檻 0）；
   本條是「X 本身沒有發生就沒有追加效果」。新卡遇到「這個情況下」**先比對卡面與既有判例屬於哪一型**，不確定就問站長，不可以自己類推。
3. 與 v5.992 optInPay（「若希望…增加 X 點傷害」，**沒有**「這個情況下」）也不同：optInPay 是付得出多少付多少、效果全額。
4. 實作：水流連打在 regPre 記下「這次真的付了」（`state._attackOptInPaid`，用完即清），regPost 只在有記號時打備戰；熱血頭擊走中央 `registerHandRevealAttack`（沒給看就只有基礎傷害）。
   守衛 test-v6672-m7-release B14（付 ⇒ 備戰 40、能量離身；不付 ⇒ 0、能量留著；突變「不看是否付費」會紅）。

## Rule 95（2026-11-27）：CI 必須用 package-lock.json 釘住的套件版本；「本機綠、CI 穩定紅」先查 CI 的套件版本（v6.672）

站長要求（2026-11-27）：「CI 第一次紅的原因請把錯誤的原因、正確的作法，寫入長期記憶、鐵律或相關skills裡面，避免之後重複犯錯」。

1. **事故**：v6.672 推送後 build 紅在 test-lib-strip-markup-sections D-4（本版沒動它）；本機、乾淨 clone＋Node 20＋`npm ci`、照 CI 順序跑前 590 支都綠，重跑 CI 仍紅。
   真因是 deploy.yml 在 `npm ci` 後的補裝步驟 `npm install @rollup/rollup-linux-x64-gnu @esbuild/linux-x64 --no-save --no-package-lock`：
   `--no-package-lock` **忽略 lock、依 package.json 的範圍重算整棵樹**（CI log「changed 198 packages」）⇒ CI 實際用的是當天 npm 最新版。
   2026-11-25 svelte 5.59.2 上架（lock 5.55.4），新版編譯那個樣本報錯 ⇒ 只在 CI 紅。也就是說 CI 長期測／建的都不是 lock 的版本。
2. **規定**：CI 的任何安裝步驟都不可以讓相依樹離開 lock。
   - 禁止在 workflow 的 run 步驟用 `--no-package-lock`、`npm install`（不帶版本）、`npm update`。
   - 平台 optional binary（npm#4828）一律走 `scripts/ci-ensure-platform-binaries.mjs`：只有缺的時候才補、裝 lock 記的版本、讓 npm 照 lock 解析；補完比對 node_modules 頂層每個套件版本＝lock，不同就讓 CI 紅。
   - 守衛 test-v6380 C2～C6（run 步驟不得帶 --no-package-lock、npm ci 的下一步就是這支、漂移判準正反對照）。
3. **排查順序**（本機含乾淨 npm ci 都綠、CI 穩定紅、本版沒動那支守衛）：
   ① 看 CI log 的安裝步驟有沒有「changed／removed N packages」；② `npm view <套件> version` 查 CI 當天的最新版；③ 本機裝那個版本實跑重現；
   ④ 修 CI 讓它回到 lock 的版本——**不要改守衛或程式去配合 CI 漂移出來的版本**。不要先假設偶發、也不要先花時間懷疑測試鏈的副作用。
4. 要升級套件（例如 svelte）是另一件事：改 package.json／lock、在本機跑全套，再推送；不可以靠 CI 默默換版本。

## Rule 96（2026-12-01）：審查意見一次修完——不要修一個、跑一輪（v6.682）

站長要求（2026-12-01）：「我建議以後要修都一起修，因為每次測試都要測試、審查很久」；接著要求「把這個方式(以後都一起修)寫入長期記憶、鐵律和相關skills裡面，避免以後遺忘」。

1. **事故**：v6.682 收到 Opus 審查報告後，我修一項就重開一次全套；複審又提小問題時再修、再重開。
   全套開了 3 次（前兩次因為又改 src 中途停掉）、審查＋複審共 3 輪，最後還留一個離線情境的小問題沒修。
2. **規定**（「一次」指每一輪把該輪所有問題批次處理，不是限制輪數）：
   - 審查報告（含 P3）全部讀完、自己重現後，**一次修完**所有要修的項目；不修的寫理由。修完跑一次全套、送一次複審。
   - 複審又提出 P1／P2 ⇒ 照 Rule 82 再一次修完 → 重跑全套 → 再複審，直到沒有 P1／P2。
   - 複審只剩 P3 ⇒ 能順手修就一起修完、重跑全套（src 有動時），並請同一位審查者快速確認這次的 diff（Rule 82 不變，不可略過）；
     不修的寫進 docs/changelog-internal.md 該版段落（未修項＋理由），**併進下一版**，不為單一小問題另起一輪或單獨出版。
   - 全套已經在跑、又要改 src ⇒ 先把這一輪所有已知的修改都做完，再停掉重跑——不要每改一處就重開一次。
   - 下一版開工時，先把上一版 changelog-internal 裡的未修 P3 一起帶進來修。
3. 仍然不變：每一版都要審查（Rule 82）；src 有動就要重跑全套；push 前全套＋CI 綠。這條規定的是「批次處理」，不是少審或少測。

## Rule 97（2026-12-15）：伺服器補丁的新功能——零成本放行、ESM 宿主、收件碼要有秘密（v6.719～v6.726）

1. **不加重負擔的收件做法**（v6.726 好友邀請進房）：要讓玩家「收到」東西時，**不開新輪詢**，搭既有輪詢的便車。
   - 例：大廳合併輪詢多帶 `&iv=<收件碼>`；新中介層掛在 `_roomsCombinedMw` 正前方（用 `layer.handle.name` 找、splice 搬移，log 印 `hoisted=true/false`）。
   - 中介層第一行必須是「記憶體裡一筆都沒有 ⇒ `return next()`」，連 req 的欄位都不讀（守衛用 Proxy 數讀取次數＝0）。
   - 要讓 204 快取跟著變：h 後面接 `~簽章`；簽章相同就把 h 還原交回（照樣 204），不同就拿掉 h 逼一次 200。過期後舊簽章自然對不上 ⇒ 只多一次 200。
2. **宿主是 ESM**：補丁裡沒有 `require`。要 crypto／fs 一律在 async 函式裡 `await import('crypto')`、`await import('fs')`；跨 IIFE 的 helper 從 `app.locals` 取。
   新區塊一律跑共用 `scripts/lib/free-names-check.mjs`（含正對照：塞一個不存在的名稱必須被抓到）。內建全域名單缺了就補進 lib，不要在守衛裡另抄一份。
3. **新區塊優先放在 `TAIL_ANCHOR`（第一個 `app.get('/api/tournament`）之前**，區塊內與註解都不可出現那個字面，否則 28 把鎖全部要重釘。
4. **任何「拿來辨識某人」的碼都要有伺服器秘密**：沒有秘密的雜湊（FNV、`_frHash`）只要知道公開的 uid 就能算 ⇒ 可偷看別人的東西（審查 P2-1）。
   - 改 HMAC-SHA256；秘密存主機檔（例 `/opt/ptcg/api/.room-invite-secret`，`mode 0o600`、`flag:'wx'`，只有 ENOENT 才新建，寫不進去記 log、退回記憶體）。
   - 碼由**本來就帶身分驗證、而且本來就會打的回應**發給本人（例 `/api/player-profile/me` 回 `roomInviteKey`），client 不自己算。
5. **三態偏好遇到舊前端**（v6.726 名片投稿互動）：舊版編輯器每次存檔都把預設值寫進 DB ⇒ DB 裡的值分不出「玩家選的」還是「順手寫的」。
   - 明確選擇另寫時間戳（`…SetAt`），新前端多送 `…Explicit:true` 旗標；伺服器只把「有時間戳的值」當明確選擇，沒旗標的預設值忽略。
   - 改預設值的版本要在 changelog-internal 寫明過渡期代價（誰的設定會被重設）。
6. 部署後用唯讀 ssh 驗：`site-version.txt`、`grep -c <哨兵> /opt/ptcg/api/server.js`、`pm2 logs --nostream | grep -F <log 關鍵字>`、秘密檔 `ls -l`（不讀內容）。

## Rule 98（2026-12-15）：舊守衛「抽原文實跑」——新 import／新名稱會讓它們炸掉（v6.726）

1. **`src/lib/game/oracle-client.ts` 不可以多 import**：test-v6245／v6246／v6392 會把整檔轉成 CJS 實跑，多一個 import 就變成 `require` 而炸掉；
   test-v6217 抽 `oracleListRoomsCombined` 原文、只注入 `oracleApi`。要接新功能 ⇒ 由新模組在載入時掛到 `globalThis`（例 `__ptcgRoomInviteHook`），
   oracle-client 讀掛勾、沒掛就跟舊版逐字相同；新守衛要補「oracle-client 沒有多 import」「掛勾就是本尊」兩條。
2. **伺服器 handler 用 `new Function(名單…)` 實跑的守衛**（test-v6659、test-v6724…）：handler 多用一個 helper ⇒ 在該守衛的名單補名稱或替身（Rule 40，不放寬斷言），
   註解寫明是哪一版、為什麼。
3. **位元組釘的還原鏈**：`python3 /tmp/gen715.py <repo> <BASE> scripts/lib/revert-vNNNN-xxx.mjs NNNN <上一版>` 產生還原表（`every` 才套用），
   上一版的 `revertVxxxxIfPresent` 開頭先呼叫新版；test-v6265 F4d 的 oracle-client 鏈與 test-v6371 的探針 prelude 要一起接。**改了 src 之後要重產還原表**。
4. 樣式區塊一律 `styleBlockOf()`（scripts/lib/svelte-style-block.mjs），不可 `lastIndexOf('<style')`（test-v6392 會擋）。
5. Svelte 5 的 `{@const}` 只能是區塊（`{#each}`／`{#if}`…）的直接子節點，不能放在元素裡面。
6. 對外 changelog 不可用第二人稱「你」（test-changelog-size-and-archive ⑫）。bump 時 test-v6272 `PREV_ALLOWED` 要含 `static/changelog-archive.html`、`changelog-bodies.html`、`changelog.html`。
7. 跑全套的順序：要改 src ⇒ 先停全套（TaskStop）→ 改完、commit／amend → `rm -rf 沙盒` → **再** `git worktree prune` → 重跑。順序反了 run-tests 會因為殘留的 worktree 登記直接失敗。
8. commit 訊息結尾的 Co-Authored-By／Claude-Session 行不要漏（v6.726 漏了，已推無法補）。

## Rule 99（2026-12-15）：小秘書（muse）的權限清單——只讀、逐項登記，加權限先問站長

站長：「包含小秘書相關的開放權限也要記下來」。小秘書是站長另一個 AI，替官方 Threads／IG 發文；**只讀，要改任何內容都要站長同意**。

| 項目 | 現況 | 版本／日期 |
|---|---|---|
| VM 帳號 | `muse`，**無 sudo**；`/home/muse/.ssh/authorized_keys` 只有小秘書公鑰（註解 hatch），前綴 `restrict,command="/usr/local/bin/ptcg-readonly-api"` | 2026-12-13 |
| ubuntu 帳號 | 已移除 hatch 公鑰（備份 `~/authorized_keys.bak-20261213`） | 2026-12-13 |
| 唯讀程式 | `/usr/local/bin/ptcg-readonly-api`：六條本機 GET（公開 champions：冠軍／四強／牌組原型＋代表卡；admin 牌組統計三支：使用率與勝率、常用牌組對戰勝率、先攻／後攻勝率）。舊版 `.bak-20261214` | v6.721、v6.725 |
| 唯讀權杖 | `/opt/ptcg/api/.readonly-stats-token`（ubuntu:muse、640）；server v2.07 `requireFirebaseAdmin` 開頭的閘只放行「本機來源＋權杖＋GET」；從外部帶權杖經 Cloudflare 或 nginx 一律 401 | v6.725 |
| Firebase | `admin@ptcg-tw-sim.com`（站長 12/14 02:37 自建）只設 `emailVerified=true`，**沒有 admin 權限** | 2026-12-14 |
| 預組上架 | `admin@ptcg-tw-sim.com` 有「預組上架專用權限」：`/api/admin-preset-decks` 只能讀目錄、預覽、新增（add）；**不能下架／復原**，也**不在 ADMIN_EMAILS**（其他 admin 端點一律 403）。身分要憑證驗證＋`emailVerified === true`＋向 Firebase Auth 再查（uid 必須是該信箱正式帳號、未停用、仍已驗證）。要立刻收回請在 Firebase 停用帳號（只撤銷 token 時舊 ID token 最多還能用 1 小時）。限制：預覽與新增各自每 2 秒 1 次、名稱 ≤30 字、牌表 ≤80 行、操作識別碼 `muse_` 開頭、上架中 ≤20／累計 ≤60 副；會讓玩家端目錄判壞的牌（例：傳說競技場右半）一律擋。名單寫死在 server_admin_patch.js `PRESET_EDITOR_EMAILS`（哨兵 v214-preset-editor）；上架工具 `scripts/sim/upload-preset.mjs`（密碼只從環境變數讀）。守衛 test-server-v214-preset-editor | server v2.14（2026-12-19 站長同意「只開預組上架」） |
| AI 練習場 | 在小秘書自己的雲端電腦 clone 公開 repo 離線跑（`scripts/sim/`），**沒有開任何主機或資料庫權限**；成果寫 md 報告交維護 AI 審核上線 | 2026-12-19 |
| 對戰紀錄 | `/api/ro/battle-matches`、`/api/ro/battle-replay`、`/api/ro/battle-steps`（`/usr/local/bin/ptcg-ro-battle.mjs`）：只讀已歸檔錦標賽，不限歷史日期，半回合與逐動作盤面快照永久保存（取消自動過期，須站長同意才可清理已完賽快照）。清單新增分頁、系統原型及勝局篩選；內部本機權杖 GET 限 `/api/ro/battle-matches`、`/api/ro/tourn-match-access`、`/api/ro/tourn-step-batches`。台北 18:30～24:00 拒絕，其餘時間均可循序讀；清單 ≤200 場、每次最多處理 4 賽事／400 候選對局、同時一個＋間隔 1.5 秒、輸出刪識別欄位。逐動作直接讀已保存批次，不補寫；無一般對戰擴充。副本與說明見 `docs/muse-readonly/` | v6.732（2026-12-18 站長同意） |
| 對戰動畫素材 | 獨立倉庫 `suenz001/ptcg-tw-sim-fx`（GitHub Pages）的 deploy key，可寫；**只能寫這一個倉庫**，碰不到正式站、主機與主倉庫。只放圖片與目錄，**演出引擎（會在玩家瀏覽器執行的程式）不可由小秘書直接上線**，要維護 AI 檢查後跟主站改版。收回：在該倉庫 Settings → Deploy keys 刪除。站長在 `/admin-animations` 按「通過」才可以播 | 2027-01-01 站長指示（金鑰由站長自己加） |
| 積分賽整場紀錄 | `/api/ro/ranked-matches`、`/api/ro/ranked-replay`（同一支 `ptcg-ro-battle.mjs`、同一把權杖與限制）：只讀目前標準賽制的對局，雙方手牌都在，輸出刪識別欄位。資料由玩家瀏覽器結算後上傳（集合 `rankedReplays`／`rankedReplayData`），只供研究。**沒有任何玩家可用的讀取端點，也不可以新增**；不告知玩家、不寫對外 changelog（站長裁定）。上限 30GB；換賽制後由站長在後台「積分賽 › 規則設定」刪除舊賽制紀錄，AI 不可自行刪 | v6.762（2026-12-25 站長同意） |

1. 要加新路徑／新權限：先問站長 → 改唯讀程式（舊版備份 `.bak-YYYYMMDD`）→ 以 `sudo -u muse` 實測新舊路徑 → **外部帶權杖必須 401** → 更新本表與長期記憶。
2. 權杖、金鑰內容一律不讀、不印、不貼；只用 `ls -l`／`stat` 確認存在與權限。
3. 改 `requireFirebaseAdmin` 或唯讀閘的版本要補「外部來源帶真權杖仍 401」的守衛（test-v6725）。

## Rule 100（2026-12-21）：Windows 上不可以用 `git worktree remove --force`／遞迴刪除去清「含 junction 的資料夾」（v6.743 事故）

- 事故：在 `E:\ptcg-tw-sim-local\` 開暫用 worktree，裡面的 `node_modules` 用 `mklink /J` 指向主工作樹 `E:\ptcg-tw-sim\node_modules`；
  `git worktree remove --force` 刪 worktree 時穿過 junction，把**主工作樹的 node_modules 整個清空**（當場告知站長，`npm ci` 依 lock 裝回）。
- 規定：
  1. 暫用工作副本一律**自己 `npm ci`** 一份 node_modules，不要用 junction 指向站長的主工作樹。
  2. 真的有 junction 的資料夾，要先 `cmd /c rmdir <junction>`（只拆連結、不刪內容）再刪整個資料夾；不可以 `git worktree remove --force`、`Remove-Item -Recurse`、`rm -rf` 直接刪。
  3. `scripts/run-tests.mjs` 的沙盒 junction 由它自己管理，不要手動刪沙盒資料夾；要重建用它的 `--sandbox-root` 換新位置。

## Rule 101（2026-12-27）：規則稽核一定要「反向查核」，結論與經驗只有一份（v6.771）

站長逐字：「這次的規則檢查是個重要的經驗，請你也務必記錄下來，之後更換維護ai的時候，也要讓他能查詢」。

- **唯一的一份**：`docs/rulings/2026-12-27-ruling-decisions.md`（33 題站長最終判定、判例索引、誤判型態表、手冊通則、資料位置）。
  碰到規則問題**先查這份**，再照 Rule 81 查判例；與舊紀錄、舊守衛、舊鐵律文字衝突時以它為準。
- **做規則稽核的固定流程**：
  1. 官方 Q&A 全量對照，每題用 applyAction 實跑，附對照組。
  2. 用卡面句子掃 H・I・J **全部**同句型的卡，不憑記憶列清單。
  3. 派一位沒參與過的人**努力推翻**每一條：重讀原文、找反方向判例、逐字比對句型、補漏卡。
  4. 才交給站長逐題判定；每題附具體例子、現在與應有的結果、判例出處、依據強度、和舊裁定的關係。
  5. 站長判定後才改程式；沒判定的不動。
- 2026-12-27 的實績：第 3 步推翻 1 題、改寫 9 題、補 5 張漏卡。**省略第 3 步就會把錯的結論交給站長。**
- 依據強度只能寫這四種：直接判例（同一張卡＋同一個效果）、手冊明文、類推、站長裁定。別張卡的判例不可以寫成直接判例。
- 「能不能使用」和「有沒有效果」是兩個問題，判例沒說到的那一個不可以自己補。
- **升版後一定要看新增檔案清單**（`git diff --stat --diff-filter=A <BASE> HEAD`）。2026-12-28 的教訓：雲端工作樹的 `node_modules` 是捷徑，`.gitignore` 寫 `node_modules/`（有斜線）只擋資料夾、擋不到捷徑，`git add -A` 把它存進提交，站長電腦切換後測試資料夾的 node_modules 連結被蓋掉、全套跑不起來。已改成 `node_modules`（沒有斜線）。

## Rule 102（2026-12-28）：skill、鐵律、長期記憶都要能交接給下一位維護 AI

站長逐字：「記得，skills、鐵律、長期記憶這些也要都能交接給下一個維護ai」。

- 有新的裁定或教訓：寫進本檔（規則判定同時寫進 `docs/rulings/`）、更新 repo 裡對應的 skill、寫進長期記憶。
- 長期記憶只有同一個帳號的 Claude 讀得到 ⇒ 同時匯出成檔案，放站長電腦的 `_handoff/memory/`。
- 還沒推上 main 的鐵律、skill，`_handoff/` 要放最新副本，並在 `讀我-交接總索引.md` 寫明正本在哪裡。
- token 可能不夠時，在能告一段落的地方先停：程式存成 commit、進度與提示詞寫完整，不要停在改到一半。

## Rule 103（2026-12-28）：守衛要自己站得住；新增路徑要看會不會撞到「靜默略過」的後處理（v6.772、v6.773）

- **守衛不可以依賴別支測試順便產生的檔案。** v6.772 把 GitHub 測試拆成 4 份後，`test-v6485` 因為別份才會產生 `.svelte-kit/tsconfig.json` 而紅。需要的檔案自己產生，或由流程先產生。
- **守衛 import 腳本時，腳本不可以順便執行主程式**（v6.773：`seo-prerender-meta.mjs` 一被 import 就改寫 `build/`）⇒ 主程式要判斷自己是不是被直接執行。
- **建置後處理「格式不同就略過」會無聲失效。** v6.773 新增 `/card/sets/…` 後，離線程式的清單修剪整段略過，檔案從 11KB 變回 248KB，建置照樣成功。新增網址前先搜 `scripts/route-preload.mjs`、`scripts/seo-prerender-meta.mjs`、`src/service-worker.ts` 的路徑樣式，建置後看檔案大小。
- 補丁最上層新增共用函式時，「把一小段抽出來跑」的舊守衛會找不到 ⇒ import `scripts/lib/v6773-server-globals.mjs`，不要在正式程式加 `typeof` 遷就守衛。

## Rule 104（2026-12-29）：回應欄位要用「可以給」的條件寫，不要用「不可以給」的條件；元件的物件 prop 每秒會換一份（v6.774）

- **敏感欄位（房號、身分）用白名單決定給不給。** v6.774 原本寫「狀態是等待中才清空房號」，結果私密房開太久、關觀戰這兩種狀態走別的分支，房號照樣漏出去 ⇒ 改成「只有真的進得去才給」。
- **不想讓人知道被封鎖，就要讓兩條路走一樣的檢查**（限速、房間、座位都先做，最後一步才分開）。只有回應欄位相同不夠，連按兩下就分辨得出來。
- **`$effect` 依賴物件 prop 時，先用 `$derived` 取出 ID。** 帶倒數的視窗每秒會收到一個新物件，直接讀 `pick.invite.id` 的 effect 每秒重跑，會把使用者剛打開的確認畫面收掉。
- **會離開本頁的流程，提示視窗要先給人按掉再換頁**（視窗掛在原本那一頁，一換頁就不見）。
- 收件類功能優先掛在現有輪詢上：前面加一支中介層，第一行就是「沒有任何邀請就放行」，回應要與原本逐字相同，並用守衛釘住。

## Rule 105（2026-12-29）：等待之後一定重驗；核准與落座是兩件事（v6.775，sol 6.2 複審 v6.774）

- **每一個 `await` 之後、真的寫入或換頁之前，都要再問一次**：還是同一個帳號嗎、現在還能去嗎。只在流程開頭檢查，等回應的那一秒玩家可能已經按了進場。
- **第一次讀到的房間不算數**：狀態、許可、代次、座位角色一律放在交易回呼裡，用當下的資料核對。
- **會離開原本那一局的流程，先在新地方坐穩再離開**，失敗就留在原局。
- **回應的先後要有號碼。** 兩條輪詢餵同一份清單時，比較晚回來的不一定比較新；連「沒變」的 204 也要推進號碼。登出再登入同一帳號也算新的一輪。
- **只有一種身分證明不夠**：收件碼要跟同一個請求驗過的登入身分一起核對；`tournIdentity` 同一個請求只驗一次，可以直接再問。
- **「已通知」＝至少一台裝置真的收到**，不是「呼叫過推播」。去重鍵用事件本身（備份時間），不要混入狀態。
- 好友模組內不可以有計時器（test-v6283 B1）⇒ 逾時用 `AbortSignal.timeout`。
- 守衛要能分辨兩層防護：突變存活時，先看是不是另一層擋住，再找「只有這一層看得出來」的斷言。

## Rule 106（2026-12-30）：補償只能動「這一次做的那一個」；修復不可以先清再抓（v6.776，sol 6.2 第二次複審）

- **等待回來要分清三種結果：成功、失敗、已經作廢**（換了帳號、離開了那間房）。作廢不可以用「空字串＝成功」帶過 ⇒ 後面的收舊房、換頁、跳訊息一律不做。
- **還座位、收房要帶「當初那個房間身分＋房間建立時間」**，而且只還「這一次才坐下」的；身分對不上就什麼都不做，交給原本的清房規則。只傳房號會動到新帳號或同房號的新房。
- **換頁接手不是再進房一次**：帶著已經坐下的身分與房間過去，讀一次確認就好。
- **核准了但沒坐成（連線問題、剛好在忙）⇒ 入口要留著**；房間真的沒了才收掉。
- **過濾清單與附帶資料要用同一份「送出那一刻」的授權**，不可以一個用查詢前的、一個用查詢後的。
- **同一個旗標不可以改意思**：新能力用新值（`ic=3`），舊網頁送的舊值維持舊行為。守衛要拿每一種還在外面跑的網頁各打一次。
- **看不到的東西變了，不該讓他重抓整份**：大廳摘要分「全部」與「只算公開房」兩種。
- **修快取要逐檔：先抓到好的，再蓋掉壞的**；任何一檔抓不到就停手，不清、不換頁。這樣主機出狀況時玩家不會一起重抓整站。
- 帳號相關的本機值，鍵要帶帳號。

## Rule 107（2026-12-30）：歸屬要由「那一次交易」說了算；壞檔要用指紋認（v6.777，sol 6.2 第三次複審）

- **站長裁定：好友在一般對戰、積分賽、錦標賽中都收得到邀請推播，要不要離開由玩家自己決定。** 畫面先說清楚後果（投降、扣分、判輸），同意後先在新房坐下、成功才離開；沒坐成就繼續原本那一局。同意只對「當下那一局、那一場」有效。要去的就是現在這一間 ⇒ 絕對不可以走「離開」那條路（同一則推播可以點兩次）。
- **能不能還座位，只看那一次交易**：真的送出過「坐下」、而且現在坐的正好是那一格。讀房間就斷線、本來就坐著、從別的分頁坐的，一律不動。「連線失敗」不等於「可能寫進去了」。
- **房號會重複使用** ⇒ 任何晚到的寫入、收房、倒數、釋放舊房，都要一起核對房間建立時間。
- **能在入座那一次一起寫的，不要另外再寫一次**（先後攻偏好）；換頁接手只讀不寫。
- **晚回來的回應要比「登入物件」與序號**，只比 uid 擋不住同帳號登出再登入；`finally` 解除忙碌也要看是不是自己那一次。
- **HTTP 200＋類型正確不代表檔案是好的**（截斷、空白）⇒ 用建置時的 `asset-hash.json` 核對。只有版本真的不同才叫「網站更新過」；其餘弄不好的一律算失敗、什麼都不清。
- **同一份資料有不同格式時，格式要算進簽章**，否則換格式會拿到 204。
- 守衛要把正式函式**接在一起**跑（頁面 × room-oracle），數每一次讀寫、看最後的座位；單支函式回傳正確不代表整條流程正確。

## Rule 108（2026-12-30）：三個入口合一之後，「人在大廳」不等於「選了線上模式」；名稱只有一份（v6.778）

- **站長裁定：全站只用玩家檔案的名稱。** 任何頁面都不要再加「你的暱稱」欄位。沒設過的人由伺服器補一個存進名片（上次報名的暱稱 → 大廳用過的名稱 → 固定的「訪客1234」），不跳提醒、不用 Google 名字、不用信箱開頭。舊紀錄與已報名的比賽保留當時的名稱。
- **判斷「在對戰分頁」只用 `atHub`**，不要再自己組 `mode === 'online' && onlineStep === 'join'`；`mode` 只在真的開始本機或線上動作時才會變。
- **合併頁面會讓原本不用的人也開始發請求**（只打 AI 的人現在也看得到房間列表）⇒ 要同時有「在畫面上、在前景、最近有操作」的條件，而且總量不可以比合併前多。
- 三個分頁共用同一副牌組（`battle-entry/selection.ts`），記住的那副不見了就顯示還沒選，不可以默默換成別副；進房後不自動套用、不自動準備。
- 電腦與手機要放在不同位置的同一個元件，可以放兩份、由 CSS 只顯示一份；兩份都不可以自己發請求。
- 伺服器端點只認「我正在打的那一場」時，前面要先核對前端送來的是哪一場（投降算錯場）。

## Rule 109（2027-01-01，v6.784）：對戰動畫專案的裁定

- 站長：要做全部寶可夢；每個攻擊動作 15～20 幀；對手出招也播；先在 AI 對戰試（預設開），之後開放玩家對戰時**預設關**。
- 勾選播動畫 ⇒ 播完才**顯示**結算；沒勾 ⇒ 照舊立刻結算。結果一律在出招當下就算好、線上先送出去，只是自己的畫面晚一點更新；動畫失敗、重新整理、略過都直接跳到結果，不可以卡局、不可以讓對手等。
- 版權：站長說已與官方確認可用（含 AI 重製）；首頁要保留權利人標註。
- 素材不放主倉庫與主機，在 `suenz001/ptcg-tw-sim-fx`。目錄判讀唯一一份 `src/lib/battle-fx/manifest.ts`：幀數、動作種類由資料決定，內容一律當不可信。
- 小秘書常畫錯角色 ⇒ 站長在 `/admin-animations` 逐隻看過，按「通過」才可以播；檢查結果綁 `rev`，重新上傳就回到待看。存 Firestore `config/fxReview`，玩家端不讀它。
- v6.786 起 AI 對戰會播：判準唯一一份 `src/lib/battle-fx/play.ts`（有沒有使出招式、播哪一隻、上限 3 秒），畫面是 `MoveFx.svelte`。玩家端只讀素材倉庫的 `approved.json`（每小時由該倉庫的排程從 `config/fxReview` 產生，rev 與圖片指紋都要相同）。沒有動畫時 `dispatch` 必須維持同步，不可以多 await。
- 素材常見錯誤先用該倉庫的 `tools/pack.py`（切平、兩隻併一格）與 `tools/fix.py`（受擊縮放、殘留底色）擋掉；造型一定要對照官方卡圖，不可以只看切圖。
- 畫面上 keyed each 的編號用流水號，不可以用 `Date.now() + Math.random()`：精度只剩約 1/4096，會撞號讓整個對戰畫面壞掉。
- 擲硬幣節奏唯一一份 `coinFlipDurations`：單枚 0.9 秒、連擲整批最多 3 秒、點一下略過；開局 2.5 秒。

## Rule 110（2027-01-01，v6.784～v6.786）：動畫專案實際出過的錯與正確做法

**網站這邊**
- 正式站 `/admin/` 底下由舊後台的資料夾接走，新頁面放進去會空白（外殼用相對路徑抓程式，兩層網址會抓錯）。錯在只用本機的 404 回退測。⇒ 後台新頁面放第一層（例：`/admin-animations`），**請站長部署前先對正式站打同一層的假網址確認會回首頁外殼**。
- 動畫接在出招與結算之間時，會「先爆結果」：要擲硬幣的招式先播動畫，等於告訴玩家擲到正面。⇒ 順序固定為 硬幣 → 招式動畫 → 結算；前一手的硬幣與出牌展示也要先等完；等待中換局、離開頁面、打開視窗都要立刻放開。
- 真瀏覽器測試偶爾出現的錯誤不可以當成環境雜訊。這次約 20 次跳一次的「對戰畫面發生錯誤」，用開發模式重跑就印出真因（動畫編號撞號），是玩家每天都會遇到的舊問題。
- GitHub Actions 的 `schedule` 不保證會準時、也可能一直不跑；不可以告訴站長「每小時會自動更新」，要看到 `event=schedule` 真的跑過才算。

**素材驗收（我自己漏看過的）**
- 工具（`pack.py`、`fix.py`）只看得出切平、大小、殘色，**看不出少手少腳、畫錯造型**。2027-01-01 我只看切圖就說「角色都畫對」「可以通過」，結果多龍畫成別的龍、烈空坐沒有前肢，後者是站長發現的。
- ⇒ 每一隻都要：① 抓官方卡圖並排看；② 數手、腳、翅膀、尾巴、角；③ attack 與 hurt 並排看是不是同一隻；④ 看打中那一幀是不是攻擊動作；⑤ 看過**每一格**，不可以只抽樣；⑥ 背景用有顏色的底（灰藍、洋紅各一次）才看得到破洞與殘色。
- 給小秘書的修改要寫清楚「哪一種才是對的」並指定參考幀。只寫「請統一」會被統一成錯的那一種（來悲粗茶的茶筅）。
- 大小、殘色、重複一幀這類機械性問題直接用程式修好再上傳，不要來回請小秘書重畫；造型錯才請它重畫。修完要加 `rev` 並叫它先 `git pull --rebase`。
- 小秘書回報「檢查全過」不算數，一律自己重跑一次並看圖。

**大小照官方身高（站長 2027-01-01，v6.787）**
- 圖畫多大不重要，網站用 `height`（官方身高）與 `body`（attack 第 1 幀量的身體 px）縮放，唯一算式是 `moveFxScale`（play.ts）；不要為了大小請小秘書重畫，也不要在別處再寫一份比例。
- 身高由小秘書到官方圖鑑查、自己先確認；維護 AI 驗收時再核對一次形態（超級進化、地區形態的身高不同），並看 `tools/size.py --preview` 的對照圖。
- 鯊魚、長條的龍，官方數字是身長 ⇒ `"measure": "length"`。
- 「訓練家的寶可夢」顏色照官方卡圖：N的索羅亞克曾被畫成綠鬃毛（照了 N 的髮色），官方是紅色。

**打擊感、畫質、畫面大小（v6.788～v6.789）**
- 只有角色在動不算演出。缺一不可：出招橫幅、蓄力、衝刺或射出、打中定格、閃光、震動、擊退、傷害數字、屬性特效。打中前不可以透露結果（蓄力光環大小不可因重擊而不同）。
- **不可以為了佔滿全螢幕放大素材**（站長 2027-01-02：「請不要放到那麼大而犧牲畫質」）。大小一律走 `play.ts` 的 `moveFxBox`（素材最多放大 1.15 倍；太小的素材停在 320px 下限、打中時鏡頭推進除外），素材畫得更大張會自動變大。
- 畫面用寬銀幕（站長：「像寬螢幕電影式一樣，只留中間的部分，類似機器人大戰」）：演出只在中間一條，上下壓黑，雙方拉開站兩側；衝刺距離跟著拉開的距離算，特效畫布跟寬銀幕一樣大。裡面的字級、間距一律照格子 `--s` 算，不可以照螢幕算（打倒時傷害數字被切掉過）。
- 新寶可夢、新特效只進素材倉庫，不改網站、不出版（站長 2027-01-02 04:00）。流程：小秘書做 → 維護 AI 審查 → 站長在後台按通過 → `tools/approve.sh` 每 30 分鐘更新清單。
- **類似的招式共用同一個特效**（站長 2027-01-02 04:36）：同屬性、同動作的加進既有特效的 `moves`，不重畫；只有招牌招式另外做。指紋只算第一招，往後加不用站長重按通過。
- 站長可能在審查前就按通過，30 分鐘內會上線；要退件時請他改按「要重畫」才會下架。朝向相反、`hit` 填錯這種用程式就能修的，維護 AI 直接修，不要來回。
- 審查時另外要看：是不是畫成另一隻（蒼炎刃鬼 0937 畫成紅蓮鎧騎 0936）；去背有沒有把身體同色的部分挖掉（綠色寶可夢用綠底）；同一段動作有沒有一下朝左一下朝右；`hit` 那一格是不是真的在攻擊；耳朵、手腳數量每一格都要對。

**畫風、縮放、特效形狀（2027-01-02 上午，站長與審查實際發現的錯）**
- **畫風一律 2D 插畫風**（站長 2027-01-02：發現「有些是模型風格、有些是2D卡通風格」；並說比較在意小秘書「接下來畫錯的機率」，推翻之前的也沒關係）。依據：005～009 批退件的 5 隻全是立體風，2D 的 35 隻沒有退件。錯的原因：審查只核對造型，沒有把不同批的第 1 幀排在一起比畫風。⇒ 每批都要把第 1 幀排成一張看。
- **整隻只能用一個縮放比例**（站長 2027-01-02：「猛雷鼓好像有忽大忽小的問題」）。錯的原因：小秘書把每一格各自放大到填滿格子，站姿大、衝出去突然縮小；我只看造型和朝向就放行 5 隻。⇒ 頭和臉每一格都要一樣大；倉庫 `tools/review.py` 會擋。
- **特效的主角要是看得出來的東西，不是光球**。前 30 個特效有 26 個都是「白光球＋放射光＋圓環」只差顏色；錯的原因是工具箱只有發光畫法，而且我每批分開看。⇒ 用 `fxlib.py` 的實心形狀；每次都跑 `tools/fx_preview.py --guess` 把全部特效排成一張，蓋住名字要猜得出招式、不可以兩個長一樣，也不可以有不雅的形狀（刺龍王水柱因此刪除）。
- 去背不可以「只留最大的一塊」：分開的花瓣、手、火焰會不見（超級晶光花整朵花消失）。細絲、飄帶去背後常變粉紅。
- 角色圖裡不畫速度線、刀光、撞擊光，那些由特效負責。
- 小秘書回報「已看圖」不可信：超級噴火龍X 打中那一格整隻不見，工具已經提醒，他仍回報看過。⇒ 能用程式擋的就寫進 `publish.sh` 擋下；其餘我自己看圖。
- 共用特效的分組要核對屬性與動作，不可以照小秘書的表放行（草屬性曾被放進水、無色放進惡）。
- 長跑模式（站長 2027-01-02：讓小秘書「自己先一路做下去」，之後再慢慢審查）：規則在素材倉庫 README。沒按通過的不會播。我審查時看 `reports/待審.md` 與 `reports/` 的圖，退件直接寫進 `reports/回饋.md` 推送，不用站長轉貼。

**第 011～013 批與第三方複查（2027-01-02 下午，實際漏掉的錯）**
- **官方全身圖要全部比，不可以抽樣**。011 批退的 12 隻都是憑印象畫造型（泥巴魚 0618 整隻畫成鯰魚王），只看縮圖和卡圖差點放行。⇒ 用官方圖鑑該形態的全身圖拼成格子，整批一次比完；小秘書也要把它當參考圖交給產圖工具。
- **每一格都要看，用「一隻一列、21 格連排、每格約 150px」的長條圖**。站長請 sol 6.2 獨立複查 188 隻，找出一批我放行的錯：站姿朝左（太陽伊布、仙子伊布、超級席多藍恩）、單一格多一顆頭、多一張臉、多一把劍、少一顆頭、鉗子變成頭。錯的原因：我看的縮圖太小，只挑覺得可疑的放大。⇒ 每格數頭、手、武器；第 1 格、最後一格、受擊首尾格的朝向一定要看；打中那格的身體不可以比其他格小。
- **不確定哪一端是前面，先查招式說明再翻**。超級基格爾德有紫色 X 的那端才是砲口，我判斷錯，把它當成朝左。
- **壞一兩格就用相鄰的好格頂替，不退件**；造型整隻錯才重畫。身上有跟底色同色的部分，去背會被挖掉（超級烏賊王深藍身體用藍底）。
- `tools/defringe.py` 會吃掉深紫、尖細的部位（超級大嘴娃的角）⇒ 跑完跟原圖比，變差就還原。用程式校正整隻顏色效果不好（吼鯨王）⇒ 直接請他重畫。
- 特效不畫身體部位（拳頭、腳、手掌、頭）：用圓形方塊拼會變成不雅的圓球。同一個特效改兩次還不行就換做法或併入共用，不要退第三次。
- 特效「排法」重複也算長一樣，不是只看顏色（「中間一顆星加外圍 8 片水晶」用了 7 次）⇒ 同一批同一種排法最多 2 個。
- 第三方（sol、子代理）的審查意見一律逐條放大看圖確認才動手；屬實就修，並把漏掉的原因寫進本條。
- **圖一換，站長舊的通過就失效、對戰不播**。審完的順序固定：修圖加 rev → `node tools/build.mjs` → `node tools/reviewed.mjs --all-except <退件>`（特效加 `fx_`）→ 推送 → 提醒站長到檢查頁按「AI 審過的一次通過」。
- 檢查頁的按鈕都放在最上面，電腦上不用滾輪就按得到（站長 2027-01-02 14:11）；高度要在真的全站版面裡量，單獨掛那一頁量會少算頂端列。
- 小秘書的排程不可以用 `/tmp` 下載整個素材倉庫（空間爆掉，通過清單停住）⇒ 只下載需要的小檔。
