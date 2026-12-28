---
name: "ptcg-card-audit"
description: "Systematic cross-card bug hunt for the ptcg-tw-sim Pokémon TCG simulator (E:\\ptcg-tw-sim). Use EVERY time Wilson says 再續一輪 / 找bug / 找真bug / 跨卡維度 audit / 全站掃一致性, or asks to audit a game mechanic (狀態施加 / 能量加速 / 弱點抵抗力 / 換寶可夢 / 擲幣 / 能量單位數 / 可否選0 / gate住不能使用 / 特性消除 / 防KO / 同名不同印刷 / picker payload 消毒 …) across all maintained cards rather than one card at a time. Also use when writing or reviewing a 守衛 / lint / 掃描器 / 突變測試 and asking 為什麼這個突變沒翻紅 or 這個守衛是不是安慰劑, or when an EXISTING guard turned red because of this version's legitimate change. Encodes the loop (dimension → enumerate by card text → diff → central convergence → HEAD-FAIL guard → immune nets → push), the official 可否選0 / gate 判準, the pending/picker structural facts, and the 十三種守衛安慰劑型態. Pairs with ptcg-push (deployment) and the long-term memory."
---

# PTCG cross-card audit (輪尋法)

This skill is the **bug-hunt methodology** that consistently finds a real bug per
round in `ptcg-tw-sim`. It does NOT replace the `ptcg-push` skill — that one owns
the git plumbing / deploy. This one owns *how to find the bug and fix it safely*.

The repo: `E:\ptcg-tw-sim` (bash mount `/sessions/<id>/mnt/ptcg-tw-sim`).
Engine in `src/lib/game/engine.ts`; card effects in `src/lib/game/effects.ts` +
`src/lib/game/effects/cards/*.ts`; shared helpers in
`src/lib/game/effects/_shared.ts`. Card data in `static/cards/*.json`
(`index.json` = live/maintained sets). Official rules in
`E:\ptcg-tw-sim\PTCG RULES\PTCG_RULES.md` — **這份檔案是裁定權威，行號可直接引用**；
歧義問 Wilson。**repo 根還有 `IRON_RULES.md`（含 Rule 24~41 = 本 skill 的姊妹篇，
⚠ 2026-09 已從 Rule 24~32 增補到 Rule 41），動 effects.ts / engine.ts / +page.svelte 前先讀。**

## ⭐ 硬規則：誠實與查證（讀在最前，違反最傷信任）

1. **絕不捏造 Wilson 說過的話。** 只引用他實際講過的；要轉述/總結前回查對話紀錄逐字確認。
   不確定就問「你剛才的意思是？」——**絕不把「我推測的意思」寫成「他說過X」**，更不能用
   捏造的用戶發言當推理前提。（實例:曾捏造「他說清快取後還是不行」「說版本v5.861但bug還在」，
   害自己往錯方向鑽、且嚴重傷信任。這是 Wilson 最在意的行為問題。）
2. **查證任何卡牌事實（卡名/招式/特性/卡面效果/機制/數值/條件）一律只用 `static/cards`
   台灣官方中文卡面。** 嚴禁英文、日文、外部 Wiki（ポケモンWiki/pkmncards）、圖片 OCR、或
   憑印象幻覺。招式讀 `attacks[].effect`，**特性讀 `abilities[].effect`（不是 `.text`）**，
   訓練家讀 `rulesText`。中文「N個」=剛好N個(`=== N`)、「N個以上」=`>= N`；基礎/進化/ex 對照
   `stage`/`subtype`/`evolvesFrom` 欄位。歧義問 Wilson，別自查外文。
   ⚠⚠ **但一張卡的事實可能同時分散在三個欄位** —— 見下方「查卡面要查全」，
   **下否定結論前必須整包印出來**。
3. **Wilson 回報的 bug 與你的測試結果矛盾時**：先用**完整流程**重現
   (`applyAction PLAY_TRAINER / ATTACK → RESOLVE_SELECTION`，不要只手動調 ATTACK_POST 或直呼
   resolver)；仍測不出就**問他實際情境**(哪個站/哪個模式/哪一步卡住)，
   **絕不擅自歸咎於快取或環境、也絕不編造他的環境或發言**。
   ⚠ **重現不出來時要誠實說重現不出來**（v6.330 的鎖鏈糬回報就是這樣，四種變體四個回合都測不出）
   —— 站長會自己再測，**不要為了交差而發明一個根因**。
4. **思考過程用繁體中文外顯**，讓 Wilson 看懂判斷根因/選修法/審風險。
5. **只維護 H/I/J 標**，G 標一律不處理(未實裝/bug都不修)；枚舉一律
   `regulationMark ∈ {H,I,J}` + live(index.json) 過濾。
   ⚠ **濾標看「卡片」的 regulationMark，不是卡包的**。
6. **Wilson 絕不簡化任何卡效果**：註解寫「簡化/暫/自動取末端/過於複雜」= 前 AI 技術債，
   看到對照卡面修（丟能量/選道具/分配一律 picker 由玩家選）。
7. **子代理／審查者的結論一律自行查證**（它曾與官方 Q&A 相反，但也多次抓到我的洞）。
   **⭐ 2026-09-06 站長指示：審查者一律派 Opus 5**（Fable 額度已用完）。
   **Wilson 驗收前先跑對抗性審查。**

## ⭐⭐ 查卡面要查全：卡片事實會**分散在多個欄位**

⚠⚠ 一張卡的事實可能同時存在於 **`abilities[].effect`**、**`attacks[].effect`**、
**`rulesText`** 三個地方 —— ⚠ **`rulesText` 可能有多段／含換行**，只讀第一段會漏。

**實例（2026-08，站長親自更正我）**：有子代理只讀 `rulesText` 就宣稱
「陳舊的鰭之化石的支援者免疫在卡面上不存在」—— **錯**。那句話在
**`abilities[0].effect`（特性「鰭之守護」）**裡。

⭐ **通則：下「卡面沒有 X」這種否定結論之前，先把該卡的所有欄位整包 dump 出來人工看過。**
否定結論的成本比肯定結論高得多（會導致「不用修」而放過真 bug）。

## Golden rule: dimension, not card

Pick ONE **mechanism** and sweep it across ALL maintained cards for an
inconsistency. Do NOT go card-by-card. A "dimension" is a rule that many cards
share, e.g.:

- 狀態施加 — 走中央 applyStatus*；擲幣 gate 狀態要讀實際 flip；三槽 status/secondary/tertiary。
- 能量加速 — 從手牌附能要 `fireOnHandEnergyAttached`；「以任意方式」分散走 startEnergyChain。
- 弱點/抵抗力 skip flags — `skipWeakRes`/`skipResistance`/`skipWeakness` 對齊卡面字眼。
- 傷害指示物 — 「為N個」= `=== N` 非 `>= N`；移動/放置 gate 全域 passive + canApplyEffectToTarget。
- 換寶可夢 — gust「選擇對手備戰」= 攻擊方選；「[由對手選擇]」= 對手選；換下清狀態 clearActiveEffects。
- 擲硬幣 — flip-until-tails / N-coin 公式；依能量數擲幣要 host-aware。
- 免疫穿透 — 「不計算受傷寶可夢身上附加效果」flat/skipDefEffects 招式，單體(engine)+多目標
  (snipe-multi flat)兩路徑都要 bypass 免疫 guard + 擲幣免傷(順滑大衣)。
- **能量單位數 host-aware** — 「能量數/個數」一律走中央 `totalEnergyUnits`(host-aware:
  燃火進化=3/新衝天Stage2=2/火箭隊=2/大竺葵繁茂基本草=2)，禁逐張 `getEnergyUnits().length`。
- bounce 到牌庫/手牌 — 帶 `extraTools`(getAllAttachedTools) + toBareCard(清三槽狀態)。
- 撤退費 / KO 獎賞 / 進化體建構 / 放備戰 getBenchLimit + justPlaced …
- **可否選 0 / gate 住不能使用** — 見下方「官方三條核心判準」。
- **picker payload 的消毒與出口**（v6.331 新掃）— 見下方「pending / picker 的四個結構性事實」。

已掃維度存在長期記憶(`reference-swept-dimensions-index` 是總表，每輪開工先讀)。挑「沒列在
表上」的新維度，或已列但有新角度的。掃完把新維度追加回總表。

---

# ⭐⭐⭐ 官方三條核心判準（v6.125–v6.128 逐條查證，**不可憑直覺推翻**）

全部出自 `PTCG RULES/PTCG_RULES.md`。這三條是「可否選 0 / 能不能使用」整個家族的地基，
**每次碰到 picker、gate、minCount 的問題，先回來看這裡，不要重新推理。**

## 判準 ①：效果完全無法執行時 —— 訓練家/特性「不能使用」，招式「可以用但效果不發動」

| 行 | 卡 | 裁定 |
|---|---|---|
| L805 | 電氣發生器（備戰無【雷】寶可夢）**物品** | 不可以 |
| L819 | 野餐籃（雙方都沒有傷害指示物）**物品** | 不可以 |
| L821 | 電氣發生器（牌庫 0 張） | 不可以 |
| L1957 | 三合一磁怪｜過度放電（棄牌區無基本能量）**特性** | 不可以 |
| L2321 | 危險光線（對手已灼傷＋混亂） | 不可以 |
| **L1578** | 鐵斑葉｜補全之網（棄牌區只有1張）**招式** | **可以** |

⚠ **兩個例外（官方明文）**：
1. **多部效果卡**只要一部分能執行就可用：奇樹 L1401／阿楓 L833／夜間學院 L1712。
2. **但「先從已知區選擇 → 然後…」**前段失敗會封殺整張：米莫莎 L837。

⇒ **gate 一律 per-card 寫在 `regG` / `getUsableAbilities`，禁寫成自動通則。**

⚠ **站長裁定（2026-08-07）**：防禦方的**免疫**不算進 gate（暗黑鈴對混亂免疫的對手仍可打出）
—— 免疫是防禦方的能力，不該讓攻擊方連卡都打不出來；L2321 只涵蓋「狀態已經存在」。

⚠ **站長標準（2026-12-28，IRON_RULES Rule 26a，取代 2026-08-08 v6.128）**：寫「必須丟手牌才可使用」＝**代價**，
只看後面那段文字；丟手牌直接寫在效果裡＝**效果**，有牌可丟就能用（牌庫 0 張也一樣）；同一張卡有判例照判例。

**最容易漏的一類**：`USE_ABILITY` 是**先標記「本回合已用特性」再執行特性函式**
⇒ 條件不符時按下去只 log 一行、**特性權已經被吃掉**（幸福蛋ex｜幸福切換就是這樣）。
所以特性的 gate 必須寫在 `getUsableAbilities`，而不是特性函式內部 early-return。

## 判準 ②：「可否選 0」的分界是**搜尋對象帶不帶條件**，不是「是不是從牌庫」

- **帶條件**的牌庫搜尋（找寶可夢卡／能量卡／特定名稱）→ 可宣告「找不到」而選 0（fail-to-find，L832）
- **無條件「任意選擇」**（任何卡都行）→ 牌庫非空一定找得到 ⇒ **必須選 ≥1**

| 行 | 卡 | 裁定 |
|---|---|---|
| L1454 | 親送無人機 | 「不可以。必須選擇1張卡。」 |
| L1708 | 仙后 | 「不可以。必須選擇1張以上的卡加入手牌中。」 |
| L2333 | **君主蛇ex｜青草命令** | 「不可以。必須選擇1張以上的卡牌加入手牌。」 |
| L1373 | 呆呆王ex｜才智頭擊 | 「不可以。**若查看牌庫，必須選擇1張以上**。」 |

⚠⚠ **卡面寫「若希望」不等於可以選 0** —— 君主蛇ex 卡面正是「**若希望**，從自己的牌庫
**任意選擇**最多3張卡加入手牌」，官方仍裁定必選 ≥1。「若希望」講的是「要不要發動整個效果」。

- 修法一律 `minCount: Math.min(1, maxCount)`（maxCount 可能因擲幣為 0，用 min 才不會卡死）。
- `selection-ui.ts` 的 `minCount >= 1` 短路正是這條，**不能拆**。
- ⚠ v6.608校正：自己私下查看頂/底N張仍非公開資訊；條件式選取可不選（官方寶可裝置3.0 Q&A；霸者咆哮/女服務生同型類推）。
  無條件指定張數/公開丟棄後選取及後續已選能量的必選目標，不適用此理由；不可一律放寬。八朔既有最多型未依本次類推改動。
- **站長例外**：丟棄型（完全體攪拌器）—— 官方四條判例都是「加入手牌」（拿利益），
  丟棄是**代價**，不類推 → 維持可選 0。

## 判準 ③：已知區（棄牌區／自己手牌／自己場上）沒有 fail-to-find

雙方都能確認內容 ⇒ 不存在「找不到」。官方 fail-to-find（L832）明文限定**牌庫**。
⇒ **gate 放行就必定有候選 ⇒ 「必選 ≥1」是正確的**（不必逐張裁定）。
反證：L837 米莫莎、L2073 釀光市（「有2張可以只選1張」——只開放「少於上限」，**從未開放 0**）。

---

# ⭐⭐⭐ 找 gate / picker 漏洞的四個高命中線索

1. **`pendingStuckEmpty`**（`+page.svelte` 的全域安全網：候選為空且 minCount>0 → 給
   「放棄（無符合卡）」鈕）。**gate 都做對的話那顆按鈕永遠不該出現** —— 它會出現＝gate 有洞。
2. **實作端已經承諾過的「可跳過」比卡面更硬**：grep resolver 有沒有
   `if (iids.length === 0) { …有意義的分支… }`、`params.titleOverride` 或 `addLog` 寫了
   「（可跳過）」「可不選」。**只要程式自己寫了，UI 就必須真的給【不選】鈕**，
   否則那個 0-branch 是永遠走不到的死碼。
   （v6.125 我曾以「卡面逐字沒有『若希望』」否決過這種案例，**判錯了**。）
3. **`filter`（顯示什麼）必須 === `validIids`（能勾什麼）** —— 兩者漂移＝玩家看得到卻勾不動。
4. **程式自己寫「可跳過」則 UI 必須給** —— 反向也成立：UI 給了【不選】但 resolver 沒有
   0-branch ＝ 送 `[]` 進去會炸或靜默吃掉。**picker 送 `[]` 代表玩家選 0，
   regPre 禁寫 `iids && iids.length > 0`**。

## ⭐⭐⭐ pending / picker 的四個**結構性事實**（v6.331，踩過才知道）

1. **`modal-choice` 的候選不在 `selectionItems` 裡。**
   `game/+page.svelte` 的 `selectionItemsRaw` 的 `switch` **沒有 `modal-choice` 這個 case**
   ⇒ 它對 modal-choice 永遠回 `[]`。任何拿 `selectionItems.length` 判斷「有沒有候選」的
   述詞，對全部 38 個 modal-choice 都會給出錯誤答案（先前 `selectionHasNoExit` 就是這樣，
   只因為 footer 的 modal-choice 分支剛好是空的才沒炸）。
   ⇒ modal-choice 的候選數一律從 **`params.options`** 算（中央 `modalChoiceCandidateCount`）。
2. **`modal-choice` 的 payload 是未消毒輸入。**
   `sanitizeSelectedIids` 的 `VALID_IIDS_GATE_EXEMPT` 含
   `damage-distribute` / `energy-distribute` / `modal-choice` / `reorder-deck-top`
   —— 它們的 payload 不是場上 iid（是選項 id 字串／重複 iid 編碼數量／順序），**必須原封放行**。
   ⇒ 這四型的 resolver **一定要自己夾制**（層數、數量、索引），不能假設輸入合法。
3. **engine 在呼叫 resolver 之前就把 `pendingSelection` 清掉。**
   所以 resolver 只要 early-return，pending 也已經關掉了 ⇒ **卡片已消耗、什麼都不做**。
   v6.331 的中央閘就是補在「清掉之前」：payload 對不上任何可按選項 ⇒ 原地退回、pending 留著。
4. **保護型的退回一定要有上限。**
   沿用 `RESOLVE_REJECT_STREAK_MAX = 3`（streak 綁在 `pendingSelection.token` 上）——
   超過上限就退回舊行為照常解析，**任何情況下都不會軟鎖**。
   ⚠ 而且「零選項／全部 disabled」時**必須放行**：那時空 payload 是玩家唯一的出口，
   擋下去會把「卡片白費」升級成**更嚴重的「畫面鎖死」**。
   ⭐ **通則：加防護閘之前先問「被我擋下來的人，還有沒有別的出口？」**

## ⭐⭐ effectKey 白名單的粒度**天生**解不了共用 resolver

站內大量 resolver 是多張卡共用的中央管線，同一個 `effectKey` 底下卡面可能一張可選 0、一張必選：

| 共用 effectKey | 可選 0 | **必選** |
|---|---|---|
| `discard-to-hand` | 長毛狗｜氣味偵測「任意選擇」 | 奇跡耳麥／釣竿MAX／水蓮的照顧／能量回收 |
| `v158-energy-chain-start` | 艾姆利多／椰蛋樹ex／莫魯貝可 | **吉利蛋｜幸運貼附「選擇1張」** |
| `h-wave2-pickup-…-stage1` | 渦輪刀鋒／啪滋啪滋充電／能量寫生 | 花舞鳥｜能量支援「附於1隻」 |

整個 key 放白名單 ＝ 讓必選的那張**跳過必付的代價**（公平性漏洞）。
⇒ **改用 `pendingSelection.params` 逐卡宣告**（現行機制：`params.allowSkipZero`）。
共用 factory 則加**必填**參數往下傳，強迫呼叫端回去讀卡面。**新卡一律用旗標，白名單不再擴充。**

⚠ **換 `effectKey` 會讓舊白名單條目變死碼**，該卡的行為無聲改變（長毛狗｜氣味偵測 v5.881
換 key 後就這樣失去了【不選】鈕，直到 v6.125 才發現）。
→ 守衛要有「白名單不得有零 producer 的死條目」這條。

---

## The loop (8 steps)

1. **Pick a dimension**（先讀 swept-dimensions-index 挑沒掃過的）。一句話講清。
2. **Enumerate by CARD TEXT** — Python 讀 live JSON，列出 effect 措辭符合該機制的每張
   招式/特性。卡面(台灣官方譯名)是唯一權威——禁陸譯/effectKey/日文/記憶中的措辭。
3. **Find the central helper / contract**（grep `_shared.ts`/`effects.ts`/`engine.ts`）。
   記下*正確*的卡怎麼做。⚠️改 bug 前 grep 全部 reg 確認**哪份生效**(重複註冊/local shadow)。
4. **Diff implementation vs card text** 逐卡。bug 是 outlier：一張用 `>=` 但卡面 exact；
   一張漏某 flag；一個 helper 誤用；一條路徑繞過中央 gate。讀**實際 handler body**。
   ⭐ **枚舉時要把「同一件事的所有寫法」都列出來對照** —— v6.331 逐一讀完 38 個
   modal-choice resolver 才看見「有的靜默 return、有的 `parseInt(iids[0] ?? '0')` 幫玩家
   選第一個、有的當成 'no'」＝**散寫法本身就是 bug 的形狀**。
5. **Fix with central convergence** — 把 outliers 收斂進單一正確 helper/述詞(必要時 export +
   刪 local 重複版)。禁手刻字面/簡化。遵鐵律與長期記憶。
   ⚠⚠ **收斂完要 grep 有沒有呼叫端保留了等價的 inline 版本** —— 判準留兩份 ＝
   針對它的守衛必然是安慰劑（IRON_RULES **Rule 38**，安慰劑型態 **11**）。
6. **Write a HEAD-FAIL regression test**(`scripts/test-*.mjs`，esbuild harness)。必須
   HEAD FAIL(把改過的檔還原成 BASE blob 重跑證明)+ 修後 PASS。加進 `package.json` test chain。
   ⚠⚠ **只加進 `iron-rules-audit.sh` 沒用**（那支是 `continue-on-error: true`，從不擋 deploy）。
   ⚠⚠ **守衛裡絕不可以 pin 死版本號或 sha**（過期後靜默失效）—— 安慰劑型態 **9**。
   ⚠⚠ **HEAD-FAIL 不可以整支 throw**（IRON_RULES **Rule 41**）：新中央述詞在 BASE 上不存在，
   直接呼叫會 TypeError ⇒ 第一條就爆、後面幾十條永遠跑不到。用哨兵包起來：
   `const F = (n) => (typeof M?.[n] === 'function' ? M[n] : () => MISSING);`
   ⇒ 讓**每一條各自誠實翻紅**，並在報告裡**逐條列出紅了哪幾條**。
7. **Run the immune nets + tsc**：`test-damage-immunity-matrix`、
   `test-attack-effect-immunity-matrix`、`test-selection-ui`、`test-v6174-selection-target-resolve`
   + 該機制相關網。push 前跑**完整 `npm test`**(deploy build job 會跑完整 npm test)。
   `tsc` 新 `TS2304`(未定義 VALUE)必須 0。
   ⚠ 完整 npm test 已 **648 步**（2026-09），後段單支就要 20~40 秒
   ⇒ **一批 8~14 支**跑，避開 ~170s bash timeout；遇到 exit 124 把批次切一半，別當成守衛壞掉。
   ⚠ `tsc` 要走 `node node_modules/typescript/bin/tsc --noEmit -p .`（`npx tsc` 會抓到別的 tsc），
   且先 `node ./node_modules/.bin/svelte-kit sync`。基準：**54 條既有錯、TS2304 = 0**。
8. **Push via `ptcg-push` skill**(bump `version.ts`；玩家可見 bug → changelog；純 test/註解/
   內部收斂**仍要 bump 版本**(SW 快取))。**驗 deploy 綠燈**。然後寫
   `reference-*` 記憶 + 更新 swept-index + 提醒 Wilson 跑 `update-tournament.bat` + 另兩支 bat。

---

# ⭐⭐ 枚舉守衛的**掃描器本身**要先被驗證會不會漏

寫「掃全站 → 斷言每個都符合」的守衛時，最大的風險不是斷言錯，是**掃描器根本沒掃到**——
那會產生一個永遠綠燈的安慰劑。連續三版都踩到：

| 版本 | 掃描器的盲點 | 後果 |
|---|---|---|
| v6.124 | regex `/放回牌庫(最)?下方/` 漏掉措辭變體「放回**對手的**牌庫下方」 | 兩張卡完全逃過列管 |
| v6.125 | 「找 `withPending(` 之後第一個 `{`」被 template literal 的 `${` 打亂括號配對 | 光子纜線被漏掉 |
| v6.125 | engine.ts 有直接寫 `return { …, pendingSelection: { … } }`，沒有 `withPending` | 力之沙漏被漏掉 |
| v6.126 | 從清單抽 key 的 regex 把**註解裡**的 `'…'` 也算進去 | 誤報「已移除的條目還在」 |
| v6.117 | 6 處**零寬字元**混在卡名/技能名裡 → effectKey 逐字比對靜默失效 | 卡效果無聲不觸發 |
| v6.272 | 只掃 **Firestore 字面**，漏掉語義同型的 Auth `listUsers` 全量迴圈 | 宣稱「全站只剩 5 個」是錯的 |

**規則**：
1. **掃描器要有下限斷言**：`ok(scanned.length > N, '只掃到 N 個，掃描器壞了？')`。
2. **卡面 regex 一律當成「會漏」**：官方措辭有變體。寫完先把全卡池掃一遍**印出來人工看**。
3. **不要用「往後找第一個 `{`」定位物件**。改以唯一錨點**往回**配對出物件開頭。
4. **剝註解再解析** —— 一律用中央 `scripts/lib/strip-comments.mjs` 的
   `stripCommentsBlankChecked`，**不要自己再寫一份剝除器**（v6.310~v6.320 為此連燒七版）。
5. **剝零寬字元**：`s.replace(/[\u200b-\u200d\ufeff]/g,'')`。
6. 能用**行為端**就別用靜態掃描，靜態只用在「行為端測不到」的地方。
7. **否定型守衛**（不得出現 X）一定要配**正對照**（餵一個違規樣本確認判準抓得到）。
8. **靜態掃描窗口用結構 anchor 截斷，禁寫死行數**：`ok(blk && blk.length < 4000, 'anchor 可能失效')`。
   ⚠ 而且「第一個／最後一個 anchor」要挑對 —— v6.331 一度用
   `lastIndexOf('<div class="sel-footer">')` 抓到 mulligan 的 footer，不是選擇面板的。
   **抓到 anchor 之後先斷言「抓到的那一段真的含有該有的特徵」。**
9. **枚舉「語義」不要枚舉「字面」**，並且**用已知的全部真兇當正對照**（見型態 10）。

---

# ⭐⭐⭐ 守衛安慰劑的**十三種型態**（2026-08-27~2026-09-08 連續踩到，本 skill 最高價值的一段）

**通則：若某個突變測試沒有翻紅，先假設「守衛沒測到」，而不是「守衛夠好」。**
每一次照這條線追下去，**都真的找到守衛的洞** —— 沒有一次是「守衛其實夠好」。
（長期記憶 `feedback-guard-placebo-eight-patterns` 有完整編號表與實例。）

### 1. 恆真斷言
只比對**分量常數**、從未求值**目標常數**；harness 又把期望值寫死
⇒ 把乘數整段刪掉，34 條斷言照樣全綠。
⭐ 修法：把 `export const` **實際求值**，**不要比字面量**。

### 2. 無差別 try/catch
把**任何**例外都算成「突變被抓到」⇒ 工具鏈壞掉時全部假 OK。
⭐ 修法：**只捕捉 `assert.AssertionError`**；並斷言「**紅在預期的那一條**」。

### 3. 被上游 gate 遮蔽而 0 紅
突變改的是函式**內層**，但測試都走呼叫端的**外層 gate**，執行流根本到不了那一行。
⭐ 修法：補**直呼中央述詞**的單元測。

### 4. 空陣列空真
掃出空集合時，「違規 0 筆」是**空真**，跟「真的乾淨」長得一模一樣。
⭐ 修法：加**下限斷言**（掃到的筆數 > N）。
⚠ 行為端也有同型：**場面上沒有合法目標 ⇒ 卡打不出去 ⇒ `validIids` 是空的 ⇒
所有 `!includes(...)` 恆成立**（v6.330 的 C1）。
⭐ 修法：**先放一個合法目標並斷言前置條件成立**，再做否定斷言。

### 5. Svelte 5 `Fragment` 節點沒有 start/end
`src.slice(node.start, node.end)` 在 `undefined` 時回**整個檔案** ⇒ 假 PASS。
⭐ 修法：自寫 `nodeRange()` 往子節點遞迴求範圍。

### 6. lint 視窗含註解
±N 行視窗只要**註解**裡提到中央述詞的名字，就能讓 lint 放行。
⭐ 修法：**先剝註解再掃**（用中央 `stripCommentsBlankChecked`）。
⚠ 反面也會出事：**自己在新註解裡引用違規字面量 ⇒ 否定型守衛假紅**（v6.330 第一版就中）。
⚠ ±N 視窗**本質是啟發式** ⇒ **行為端才是主防線**。

### 7. ⚠⚠ 白名單條目判錯而放行（最貴的一次）
曾把兩條放進白名單，理由「沒印該特性的印刷不會呼叫到」—— **判斷錯誤**：
持有者在**備戰**就會觸發、加成落在**同名的攻擊者**身上 ⇒ 放行了 **KO 級**傷害 bug。
⭐⭐ **每一條白名單都必須附「為什麼安全」的行為端證明（跑一個實際盤面）。**

### 8. 字面樣式排除
lint 只認 `.stage === 'Basic'`，不認等價的 `supertype === 'Pokemon' && !evolvesFrom`。
⭐ 修法：**枚舉所有等價寫法**，並**加掃「同義的本地 helper 定義」**。

### 9. ⚠⚠ pin 死版本號／sha 的斷言（**過期後靜默失效**）
「首頁第一則必須是 v6.2XX」「`BASE_SHA` ＝某一版」——那一版被取代的當下就不再守了，**且不會紅**。
**實例**：`test-v6265` 的 server pin 自 v6.268 起就沒在守，到 v6.270 才炸出來。
（⚠ **CI 淺複製會讓它 SKIP 所以看不到** —— 一上 `fetch-depth: 0` 就會立刻擋 deploy。）
⭐ 改成不綁版本的等價條件（單調遞減／tail sha256／「≥ 某版**且兩邊一致**」）。
⚠ 變體：**pin 整檔 sha256** —— 合法改一個常數就誤紅。只鎖「不許變的那個區塊」。

### 10. ⚠⚠ 掃描器只掃**字面**，漏掉**語義同型**的
v6.272 只掃 Firestore 字面，漏掉 Firebase Auth `listUsers` 的全量 `do-while`。
⭐ 1) **枚舉語義**不是字面；2) **用已知的全部真兇當正對照**（必須全部抓到）；
3) 下窮盡結論前先問：**我的判準是字面還是語義？**

### 11. ⚠⚠⚠ **判準寫了兩份**（中央一份，呼叫端就地又抄一次）— 2026-09-08，最陰險
`modalChoicePayloadValid()` 沒有呼叫中央的 `modalChoiceEnabledOptions()`，
而是就地 `all.filter(o => o.disabled !== true)` **再寫一次**。
⇒ **把中央那份的 disabled 過濾整段拿掉，當時 43 條守衛全部照樣綠。**
後果是真的：候選數會把 disabled 算成候選 ⇒「全部 disabled」時不長逃生鈕＝畫面鎖死。

⭐⭐⭐ **突變存活時，第一個要查的不是「測資夠不夠」，是「這個判準是不是有兩份」。**
突變只改得到其中一份，另一份會把行為撐住 ⇒ 守衛看起來很認真，其實測不到。
⭐ 反安慰劑自檢同理：自檢若只是把判準**再抄一次**餵樣本，它在任何版本都恆綠
⇒ **自檢必須呼叫與正式斷言同一個函式**。
（= IRON_RULES **Rule 38**。這是型態 3 的孿生兄弟，但更陰險：不是被遮蔽，是**根本沒共用**。）

### 12. ⚠⚠ 「零回歸」斷言餵了一個**讓兩條路徑碰巧同值**的輸入
為了守「非 modal-choice 仍讀呼叫端傳進來的 `candidateCount`」，守衛寫了
`selectionHasNoExit({type:'bench-choose', minCount:1}, 0) === true`。
但 `candidateCount = 0` 時「讀它」與「一律改讀 `params.options` 重算」**答案相同**
⇒ 把那個三元式整個拿掉照樣全綠。

⭐⭐ **要證明「某個參數還在被讀」，就必須餵一個「讀它 vs 不讀它會給出不同答案」的值**
（這裡是 `candidateCount = 3`）。
⚠ `0` / `[]` / `undefined` / 空集合是**最容易讓兩條路徑碰巧一致**的輸入。
⭐ 寫任何「本版沒有動到 X」的零回歸斷言時先自問：
**「把 X 那段刪掉，這一條會不會照樣綠？」** 不確定就當場做那個突變。
（= IRON_RULES **Rule 39**。）

### 13. ⚠ HEAD-FAIL 整支 throw ⇒ 只證明了第一條
新中央述詞在 BASE 上不存在，直接呼叫 `TypeError` ⇒ 守衛在**第一條**就爆掉，
後面幾十條（含真正的行為端證明）永遠跑不到。
⭐ 修法：缺席的東西用哨兵包起來；報告要**逐條列出紅了哪幾條**。
（= IRON_RULES **Rule 41**。）

---

⚠ **附帶（做突變測試本身的坑）**：
- 「**弄壞工具鏈**」型的突變**只在沙盒成立** —— CI 上 esbuild 會忽略壞掉的路徑照樣跑完。
  ⇒ 改用**確定性替身**，並**先用正對照斷言「工具鏈真的壞了」**。
- **突變必須落在「你想守的那個邊際帶」** —— 「把掃描器打殘」型的突變任何下限都會紅，
  證明不了下限值本身的價值（v6.326 做了 21 個突變仍漏掉真回歸）。
- **等價突變要誠實標記**，不要為了湊「全殺」而補假條件。
  實例：`typeof first === 'string'` → `first != null`，後面接的是 `enabled.some(o => o.id === first)`，
  `===` 已保證型別 ⇒ **真的等價**，如實寫「1 個等價突變存活」。

## ⭐⭐⭐ 既有守衛因為「本版的合法改動」而翻紅時（IRON_RULES **Rule 40**）

⭐ **預設紀律仍然是：既有守衛被我這一版弄紅了，那是好事 —— 照它說的修，
絕不用「放寬判準／加白名單／改斷言」讓它變綠。**

但有一類例外：**它守的意圖沒有被破壞，只是觀測點被本版蓋住了**。
判準只有一句：**「它原本要守的那個意圖，本版有沒有破壞掉？」** v6.331 一次遇到三種：

1. **釘死字面量** —— `test-v6175` 把 AI 無進展保險絲的 payload 釘成字面量 `[]`，
   本版改走中央 helper 就紅。
   ✅ 改成「`[]` **或** `aiStuckSelectionPayload(...)`」二選一（**不可放寬成「任意運算式」**，
   那樣寫成 `undefined` 也會綠），並補反安慰劑：payload 換成 `undefined` 必須紅。
2. **整檔逐字 pin** —— `test-v6265` F4 把 `engine.ts` 逐字釘在某版 blob。
   ✅ 照該檔既有慣例（v6.267/v6.270/v6.280/v6.310），本版的合法新增用
   `// >>> vNNNN-xxx` / `// <<< vNNNN-xxx` 哨兵框起來，剝除後仍必須逐字等於 BASE blob；
   ⭐ 並斷言「**剝除後真的有變**」（`ok(s2 !== s1, '哨兵不在了（剝除器過期）')`）。
   ⚠⚠ **凡是要動 `engine.ts` 的版本都要補這組哨兵**，否則有完整歷史的環境一定紅。
3. **新防護層把舊守衛的觀測點蓋住** —— `test-v6330` C3 斷言「送做不到的層數之後不可以是
   『pending 關掉且沒退化』」，但 v6.331 的中央閘會先把它退回。
   ✅ 改成**兩層各自驗**：走 `applyAction` 驗新的第一層（閘），**直呼 resolver** 驗第二層（夾制）。
   ⚠ 只改成驗第一層＝**把上一版的修正守空了**（實測：拿掉 v6.330 的夾制，只驗第一層不會紅）。

⭐ **通則：新增的防護層會把舊守衛的觀測點蓋住。加防護層時要主動去看
「哪幾支舊守衛的斷言路徑被我擋掉了」，並把那些斷言改成直呼被守的那一層。**

---

## ⚠⚠ 用 `push <sha>:refs/heads/main` 之後，後續 patch 的 base 必須是**那個 sha**

v6.126 照慣例用 `git cat-file -p HEAD:<path>` 當 base → 讀到兩版之前的內容，
**把 v6.125 的整批改動無聲回捲**，靠 v6.125 的守衛從 9 PASS 掉到 4 PASS 才發現。

→ **只要這一版是用 sha push 的，下一版的 base 與 `commit-tree -p` 一律寫死那個 sha。**
→ **每次 patch 完，跑上一版的守衛當金絲雀** —— 守衛突然變紅通常不是新 bug，是 base 抓錯。
→ ⚠ **絕不用 `git status` 判斷工作樹狀態**（mount 的 index 不可信，且 `status` 會刷新 index）。
   斷線／重派之後要確認遠端在哪，用 `git ls-remote origin main`。

---

## The esbuild harness (copy this shape)

沙盒(Linux)跑 esbuild test：mount 的 node_modules 可能是 Windows binary。做法：
`/tmp/wNNN` 用 `git archive <sha> | tar -x` 展開 + symlink mount 的 `node_modules`
+ 下載對應版本的 linux esbuild binary：

```bash
# ⚠ 版本必須跟 mount 的 node_modules 一致，否則 "Host version does not match binary version"
V=$(node -p "require('/…/mnt/ptcg-tw-sim/node_modules/esbuild/package.json').version")
curl -sL "https://registry.npmjs.org/@esbuild/linux-x64/-/linux-x64-$V.tgz" | tar -xz -C /tmp/ebx
export ESBUILD_BINARY_PATH=/tmp/ebx/package/bin/esbuild
```

### ⭐⭐⭐ 沙盒**一定要有 `.git`**（2026-09-08 才學會的正解）
沒有 `.git` 的沙盒會讓這幾支變成**假訊號**：
`test-lib-strip-comments` / `test-lib-strip-markup-sections`（**假紅**）、
`test-v6272 ⑩`（SHALLOW-SKIP ＝**假綠**，動了 `src/`／`static/` 的版本一定要驗這條）、
`test-v6264 F`（同上）、`test-v6265 F4/F5`。
`git fetch` 走 mount **超過兩分鐘還跑不完**（工具上限 ~170 秒 ⇒ 一定逾時）。正解三行：

```bash
cd /tmp/wNNN && git init -q
echo /sessions/<id>/mnt/ptcg-tw-sim/.git/objects > .git/objects/info/alternates
git update-ref refs/heads/main <BASE_SHA> && git symbolic-ref HEAD refs/heads/main
```
⇒ 三秒完成，`git cat-file -p HEAD:<path>` 拿 BASE、工作樹是本版。
⚠ 補上 `.git` 之後**要把先前跑過的批次重跑**（先前的綠是在「沒有歷史」的環境拿到的）。

### ⚠⚠ 沙盒維運的三個坑
- **`/tmp` 只有 ~9.6G**。滿了以後 esbuild 只會說 `no space left on device`，看起來像那支守衛壞了。
  **先 `df -h /tmp`**，清掉舊沙盒。
- ⚠⚠⚠ **清舊沙盒前先確認 `node_modules` 不是 symlink 指過去** ——
  曾 `rm -rf /tmp/w328` 把 `/tmp/w331/node_modules`（symlink）一起弄斷。
  ⭐ 通則：**node_modules 目錄要獨立於任何一個沙盒樹**（放 `/tmp/nmNNN`），別串成依賴鏈。
- **`npx tsc` 會抓到別的 tsc**（印「This is not the tsc command you are looking for」）
  ⇒ 一律 `node node_modules/typescript/bin/tsc --noEmit -p .`，且先 `svelte-kit sync`。

```js
import { build } from 'esbuild';
import { readFileSync, readdirSync, writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const S = join(ROOT, '.x-s.js'), E = join(ROOT, '.x-e.ts'), O = join(ROOT, '.x-o.mjs');
process.on('exit', () => { for (const p of [S,E,O]) { try { unlinkSync(p); } catch {} } });
writeFileSync(S, 'export const base="";');
writeFileSync(E, "export { ATTACK_POST, ATTACK_PRE, RESOLVERS, TRAINER_EFFECTS } from './src/lib/game/effects/_shared';\n"
              + "export { applyAction } from './src/lib/game/engine';\nimport './src/lib/game/effects';");
await build({ entryPoints:[E], outfile:O, bundle:true, format:'esm', platform:'node',
  target:'node20', alias:{ '$lib': join(ROOT,'src/lib'), '$app/paths': S }, logLevel:'error' });
const mod = await import(pathToFileURL(O).href);
const dir = join(ROOT, 'static/cards');
const live = new Set(JSON.parse(readFileSync(join(dir,'index.json'),'utf8')).map(e=>e.code));
const pool = new Map();
for (const f of readdirSync(dir)) { if (!f.endsWith('.json')||f==='index.json'||!live.has(f.slice(0,-5))) continue;
  for (const c of JSON.parse(readFileSync(join(dir,f),'utf8'))) if (c?.id!=null) pool.set(String(c.id), c); }
```

Driving patterns:
- `mod.ATTACK_PRE.get('卡名|招式名')(state, aIdx, pool, {})` → `{ state, damage, skip… }`.
- `mod.ATTACK_POST.get(key)(state, aIdx, pool, {})` → returns state (may open `pendingSelection`).
- **完整流程**(當手動 ATTACK_POST 測不出 Wilson 回報的 bug 時，用這個更貼近實戰):
  `mod.applyAction(state, { type:'ATTACK', attackIndex:0, actorIdx:0 }, pool)` → 開 picker →
  `mod.applyAction(state, { type:'RESOLVE_SELECTION', selectedIids:[iid], pendingToken: st.pendingSelection.token }, pool)`.
  ⚠ **多段 picker 一定要帶 `pendingToken`**（v6.175 的錯位閘會退回沒帶的舊 payload）。
- **`RESOLVERS.get(key)(state, idx, iids, params, pool)`** —— 要**繞過 engine 的閘**直接驗
  resolver 那一層時用（見上方 Rule 40 第 3 種）。
- Trainer/Item: `mod.TRAINER_EFFECTS.get('卡名')(state, idx, pool)`；
  gate 用 `mod.TRAINER_GUARDS.get('卡名')(state, idx, pool)`；特性 gate 用 `getUsableAbilities`。
- Force coins: 覆寫 `Math.random`(`<0.5`=正面)。多幣傷害卡讀 state `_lastCoinHeads`。
- 最小 state 手建：`{ phase:'playing', turnPhase:'main', activePlayerIndex:0, firstPlayerIdx:0,
  turn:5, isFirstTurn:false, log:[], pendingSelection:undefined, setupDone:[true,true],
  players:[{name,active,bench,hand,deck,discard,prizes}, …] }`.
  ⚠ log 的元素是**物件**不是字串 —— 印出來要 `l?.message ?? l`，直接 join 會得到 `[object Object]`。

⚠ **fixture 坑**：基本能量卡名是 `基本【草】能量`；`supertype` 是 `Pokemon`（無重音）；
測試盤面要用**真的**符合條件的卡 —— 我曾因為測試盤面不精確而誤判三張卡有 bug。
⚠ **要測「進化堆疊深度 2」就得真的疊兩層**（`evolvedFromStack` 兩筆，或連呼兩次
`buildEvolvedInstance`）—— 深度 1 會走 fast-path，測不到你想測的那條路。

**HEAD-FAIL proof**(non-negotiable)：把改過的檔各自 `git cat-file -p <BASE>:<path> > <file>`，
跑 test(必須 FAIL、而且要**逐條列出紅了哪幾條**)，再還原修後版。
HEAD 也 PASS 的 test 證明不了任何事。

## Footguns (這些咬過人 — verify, don't assume)

- **同名 helper 跨檔參數順序/行為相反**。改 call 前確認該檔 import 解析到哪個定義。
- **Local helper 遮蔽中央版** — 卡檔可定義同名 function 蓋掉中央的。
  ⚠ **名字不同的同義本地 helper**（`isBasicOnField` vs 中央版）也算遮蔽，而且躲得過 lint。
  ⚠ **同一個檔案裡就地再寫一次判準**也算（安慰劑型態 11）。
- **忘記 import 中央 helper = runtime 炸彈**，專案 `tsc -p` 可能假綠 → 跑 `test-ts2304-scan`。
- **Mount 讀取截斷**大檔(effects.ts >1MB / +page.svelte 1.4MB，靜默截斷)。
  大檔一律 `git cat-file -p <sha>:<path>` 讀 + `os.write` 寫；**Edit 工具改 .ts 會 NUL 損壞**。
  ⚠ **站長的本機工作樹也可能落後** → **一律以 BASE blob 為準**。
- **循環 import 下模組層級 `const` 會 TDZ**。
  ⭐ 反過來說：**零 import 的檔案（如 `selection-ui.ts`）可以被任何人 import，不會成環**
  —— 純述詞下沉到那種檔案是最安全的收斂位置。
- **別 grep bundle**(server-engine.cjs/minified)判效果存在；只有行為測試權威。
  判某張卡有沒有實裝用 harness `getAbilityFn`，**禁 grep / toString**。
  ⭐ 反之，要確認「**線上正式站到底跑哪一份 code**」，最可靠的是 **curl 線上 bundle 找字串並計次**。
- **TS2304 on TYPE**(如 PlayerState)被 esbuild 抹除=無害；on VALUE=runtime 崩。
- **Window-grep 假陽性**：`±N行` grep 抓到鄰居的 flag。改前讀實際 `regPre/regPost/regR` body。
- ⚠⚠ **只看 `grep -c` 的數字就下結論會出錯** —— 曾以「命中 2 次」宣稱有重複註冊，
  實際上其中一次在註解區塊。**計數只能當線索，結論一律回去看那幾行**。
- **bug 可能是 test 不是 code** — 若「修正」弄壞卡面 guard，多半是誤讀 local helper 簽名。
- **看到「這張卡不吃任何加成」這種硬限制，先查出處是不是舊版卡面**（repo 有 `*_jp_legacy.json`）。
- **中央述詞寫好 ≠ 消費點有接**；消費點要拆**判定端**與**動作端**各問一次。
- **老腳本想知道怎麼用先 `head -30` 讀檔頭，別試跑**。
- **GameState per-player 欄位一律 `{p1,p2}` 禁 `T[][]`** —— Firestore 不支援巢狀陣列。
- ⚠ **UI 的 `options` 一律要是 `{ id, text }` 物件** —— 寫成字串陣列時 `opt.text`/`opt.id`
  都是 `undefined` ⇒ 玩家看到**沒有文字的空白按鈕**、payload 送出 `[undefined]`。
  （v6.331 在「小霞的朝氣」抓到兩處，全站只有那兩處。）

## Output discipline

誠實。維度乾淨就說乾淨(可留一個 guard test)，**別發明 bug**。verified-clean invariant + 永久
guard 是合法的一輪結果。找到真 bug 時，交付物 = 中央收斂 fix + HEAD-FAIL test 進 CI + 記憶 +
deploy 提醒。回應簡潔(Wilson 偏好精簡)，思考外顯用繁中，絕不捏造/幻覺。
**Wilson 要的是結論，不是素材。**

⚠⚠ **重大改動一定要另派一個「對抗性審查者」（Opus 5、全新 context、對抗性 prompt）複驗** ——
實作者自報全綠，仍屢次被獨立審查抓到真問題。**自報綠燈不是驗收。**
⭐ **我先前講錯的話要主動更正** —— v6.331 我先跟站長說「放棄鈕會誤現在 modal-choice 上」，
讀完 footer 才發現那個分支本來就是空的。**發現自己先前的診斷錯了，要在報告最前面講清楚**，
不要讓錯誤結論留在站長腦裡。

## 已掃維度補充（不完整，總表在長期記憶 `reference-swept-dimensions-index`）
- 傷害修改漏寫戰鬥log：缺口在 effects.ts `dealAttackDamageToTarget` 後段減傷漏 addLog。
- 看/排對手牌庫頂：UI 取「被看/被操作的卡」一律讀 `sourcePlayerIdx`(非 actorIdx)。
- 放置傷害指示物 vs 造成傷害：卡面「放置N個傷害指示物」= attack-effect(太晶備戰不擋、不計弱抗)；
  「受到N傷害」= attack-damage(太晶會擋)。**查卡面動詞決定 kind。**
- 「重洗放回牌庫**下方**」只洗那幾張；「放回牌庫**並重洗**」(無「下方」)洗整副 ——
  **由卡面文字驅動禁由寫法猜**。中央 `deckWithCardsToBottom(rest, toBottom, mode)`，`mode` **必填**。
- 同一個效果掛在兩個 hook 上會 double fire → `TOOL_ON_KO_MIRRORED_FROM_DAMAGED` + `onDamagedAlreadyFired`。

### ⭐⭐ 2026-08-27~29 新掃的維度（v6.250~v6.262）
- **場上【基礎】寶可夢（v6.250~251）** —— 中央 `isBasicPokemonOnField`。化石在**場上**＝基礎；
  在**手牌／牌庫／棄牌區**＝物品卡。官方：場上 L783/L787；非場上 L789/L795/L572。
  ⚠⚠ **禁用 `subtype === 'Basic'`**（會被 ex 覆蓋）；手刻樣式有**兩種**，只掃一種會全漏。
- **特性消除的消費點（v6.253~255）** —— 消費點必須問「那個特性**此刻**還算不算數」。
  消除源共 **7 個**：初始化／暗夜羽擊／黏著束縛／濕氣／監視塔／熔岩洞／招式旗標。
  ⚠ 光之翼與化隱**只豁免「對手寶可夢特性」來源**，**不**豁免競技場卡。
- **防 KO 時的 hook 覆蓋（v6.253）** —— `preventedKO` 成功時兩個分支都不跑 ⇒ 道具 hook 整批漏觸發。
  ⚠ 官方 **L1933**：防 KO 之後身上留下的指示物是 **HP − 10**。
- **同名不同印刷（v6.257）** —— **場上**用 `hasEffectiveAbilityByInst`、**非場上**用 `cardPrintsAbility`。
- **被動加成的 gate 主詞（v6.258）** —— 「**這隻**」＝自指；「**自己的**」＝全場。
- **獎賞修正（v6.259）** —— ⚠⚠ 不可以用「先拿完再退回去」的 claw-back（會偷走玩家的真手牌）。
- **on-KO 的位置限定（v6.260）** —— 卡面**有沒有寫**「在戰鬥場」決定備戰被 KO 要不要觸發。
- **「從手牌使出」的限定（v6.262）** —— 招式複製支援者效果**不算**「從手牌使出的支援者」。

### ⭐⭐ 2026-09-08 新掃的維度（v6.330~v6.331）
- **退化層數（v6.330）** —— 選項數必須讀**實際堆疊深度** `evolvedFromStack.length`
  （中央 `devolvableLayers`），**不可以用卡面印的 `stage` 推論**：
  神奇糖果跳階進化的【2階】深度其實只有 1，給「退 2 層」會撞「堆疊深度不足」而取消，
  **卡片白白浪費**。深度 0（被直接放置的進化寶可夢）一律不列為可選目標。
- **modal-choice 的空／無效 payload（v6.331）** —— 見上方「pending / picker 的四個結構性事實」。
  全站 38 個 modal-choice resolver 對空 choice 的寫法是散的
  ⇒ 收斂成 engine 的中央閘（`modalChoicePayloadValid`），
  外加 UI 逃生口（零選項時才出現）與 AI 保險絲的中央 payload。