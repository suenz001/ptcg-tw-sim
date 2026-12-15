---
name: "ptcg-engine-change-wiring"
description: "改 ptcg-tw-sim 的 src/lib/game/engine.ts／effects.ts／defense.ts 時使用：哨兵與本版行為守衛（engine-strip 還原器已退休）、化隱／光之翼等「不受對手效果影響」的中央判準、卡面多欄位查證、兩條傷害路徑都要測、KO 獎賞修正與 log 的中央管線。"
---

# 改對戰引擎（engine.ts／effects.ts／defense.ts）的配套

權威來源：`IRON_RULES.md` **Rule 38／40／41／54／69／72／77／79／81**。搭配 `ptcg-card-audit`（找 bug 方法論）、`ptcg-rulings-first`（查判例）、`ptcg-full-suite`（全套）、`ptcg-bundle-handoff`（推送與部署）。
**思考過程、註解一律繁體中文。卡片事實只取 `static/cards` 台灣官方卡面；只處理 H／I／J 標（G 標不在標準賽範圍）。**

---

## ⭐⭐⭐ 零、有疑問先找判例，找到判例才動手（站長 2026-10-10，IRON_RULES Rule 81）

站長逐字：「請你記住，有疑問時務必先尋找判例確認」。

- 牽涉卡牌規則／效果判定的任何疑問（該不該生效、誰選、順序、昏厥與獎賞、指示物去向、可不可以選 0……），**改行為之前先查判例**：
  1. `PTCG RULES/PTCG_RULES.md`（站內整理至 2026-04-28，行號可直接引用）；
  2. 台灣官方 Q&A 資料庫 `https://asia.pokemon-card.com/tw/rules/search/?pageNo=N&regulation=1`（之後的新判例只在這裡；WebFetch／WebSearch 用卡名或特性名查）；
  3. 同型判例：同一句卡面措辭、同一機制（改放傷害指示物、受到招式的傷害而昏厥、防止昏厥、不受特性效果影響）。
- 找到 ⇒ 照判例做，註解逐字抄 Q 與 A 並附出處（擴充包名要寫對）。找不到 ⇒ **不可憑推理改既有行為**，維持原狀、把推論列給站長裁定；依同一句措辭類推的延伸要明講「類推，不是直接判例」。
- **反例（v6.523 第一稿）**：腎上腺腦力選到化隱，舊 log 寫「已回復來源傷害」卻沒放回，我推論「指示物憑空消失＝bug」改成放回來源。
  官方 Q&A（深淵之瞳）：「可以。但是，這個情況下，因特性『化隱』的效果，斯魔茶不受特性的效果影響，因此移除選擇的傷害指示物後，即結束處理。」
  ⇒ 原行為才對，錯的只有 log。**「看起來像 bug」不是改行為的理由，判例才是。**
- 審查者（Fable／Opus）建議「行為應改成 X」時同樣先查判例；與判例無關的設計決定（例：狙擊路徑無法暫停 ⇒ 防昏厥一律先特性）回報時標明「設計決定，沒有判例」。

---

## 一、engine.ts 改動的配套（2026-10-01 起：整檔位元組釘已退休）

⛔ **不要再寫 `scripts/lib/engine-strip-vNNNN.mjs`，也不要去接 test-v6265／v6375／v6371 的剝除鏈。**
站長裁定（瘦身計畫 C2，IRON_RULES Rule 54 開頭的退休說明＋Rule 77）：engine.ts 只比對「當時那一版真正改到的函式」；
v6.265 與 v6.375 實際沒有改到任何 engine 函式 ⇒ 它們的整檔逐字釘（F4c、F0b 等）與 19 支還原器已刪除，
只剩 `engine-strip-v6419.mjs`、`engine-strip-v6421.mjs` 兩支（test-v6361／v6369 用來數「drain 呼叫點」，**不要刪、也不要再仿造**）。

改 engine.ts 現在要做的：
1. 改動照舊用 `// >>> vNNNN-xxx` ／ `// <<< vNNNN-xxx` 哨兵框住（方便日後定位，也有守衛數哨兵成對）。
2. 補**本版自己的行為守衛**（HEAD-FAIL＋正對照＋突變），斷言落在行為層，不是釘整檔字面。
3. 若某支既有守衛是「釘某個函式／某段字面」而本版合法改到它 ⇒ 依 Rule 40 判準往上移（白名單式還原、該函式範圍內比對），
   **不可**為此重新長出整檔還原器。
4. 慢測試不可跳過：動 engine.ts ⇒ `test-v6375`、`test-v6376`、`test-evolve-iid-regression`（1000 seeds）都要單跑過
   （全套裡 evolve-iid 在沙盒常因計時紀錄被清而 TIMEOUT 120s ⇒ 單獨重跑，過了才算）。
5. 站長要求修 bug 前後都要跑 **harness 與免疫測試網**：`scripts/test-ai-sim-harness.mjs` ＋ `ls scripts/test-*immun*.mjs`（約 35 支）；
   修改前先跑一次當基準，改完再跑一次。

---

## 二、「不受對手的…效果影響」的唯一判準

- 化隱（「這隻寶可夢不會受到對手的招式與特性的效果的影響。」）、光之翼（不受對手特性效果）……
  一律只問 defense.ts：
  ```ts
  isImmuneToOppAbilityEffect(state, sourceIdx, target, pool, counterPlacement)   // boolean
  oppAbilityEffectBlockReason(state, sourceIdx, target, pool, counterPlacement)  // 理由字串或 null（log 用）
  ```
  底層是 `canApplyEffectToTarget(kind='ability-effect')`（含特性消除閘、「對手的」方向判定）。
  `sourceIdx` ＝ 特性效果的**施放方**；受傷反擊時 ＝ 被打的那一方，`target` ＝ 攻擊方戰鬥位。
- ⚠ `counterPlacement` **必填**（anti-pattern-lint V）：放置／移轉傷害指示物 ⇒ `true`；效果昏厥、換位、退化、丟道具、狀態 ⇒ `false`。
  它決定對戰圓形競技場擋不擋（只擋放指示物）。target 在備戰時會把競技場級的備戰防護一起算。
- **禁止再寫死 `hasEffectiveAbilityByInst(…, '光之翼')`**（v6.427 前有 5 處，化隱全漏）。
- 擋下時的 log 只有一份：`blockedRetaliationNames(state, dIdx, defInst, defCard, pool, 'damaged'|'ko'|'all')` ＋ `blockedRetaliationLog(...)`；
  只列「本來會觸發」的反擊（原本 engine 列出防守方全部特性 ⇒ 化隱打雪妖女印「冰冷之帳 無效」）。
- 例外：只作用在持有者**自己那一側**的受傷觸發（火箭隊的瓦斯彈｜警備濁霧：從自己牌庫放寶可夢）**不受攻擊方豁免 gate**。
- `source='ability'` 的效果昏厥（耿鬼ex｜死亡宣告）走 legacy `canApplyAttackEffectToTarget`，它的表只登記化隱 ⇒ 要再問 `oppAbilityEffectBlockReason(..., false)`。
- 冰冷之帳（雙方有特性的寶可夢各放 1 個）：化隱／光之翼只擋**對手的**雪妖女，自家的照放。
- 「某隻寶可夢有沒有某個特性（且有效）」一律走 `hasEffectiveAbilityByInst`；用 `ab.name === '影藏'` 字面比對會被 test-v6202 20d 擋（v6.471 實例）。
- 改放傷害指示物（腎上腺腦力等）選到化隱／光之翼／對戰圓形競技場備戰：官方判例＝可以選，**選擇的指示物移除、效果結束**（不放回來源）。

---

## 三、卡面事實會分散在多個欄位

- `abilities[].effect`／`attacks[].effect`／`rulesText`（可能多段）三處都要看。
- 實例：**陳舊的頭蓋化石｜頭蓋尖刺**在 M5 id 19215 是 `abilities[0]`、`label: "特性"` —— 舊註解「化石無 abilities／非特性，不受光之翼擋」是 v5.494 當時資料的狀況，已過期。
  ⇒ 它受化隱／光之翼（攻擊方豁免）與火箭隊的監視塔（化石是 HP60【無】基礎）影響。
- 下「不是特性／卡面沒有 X」這種否定結論之前，**整包 dump 該卡所有欄位**人工看過。
- 卡號一律從卡庫實查，不憑記憶：例 `16916` 是耿鬼ex（侵蝕詛咒），超級耿鬼ex（影藏）是 `15978`（v6.471 寫守衛時踩過）。

---

## 四、守衛要覆蓋兩條傷害路徑

| 路徑 | 怎麼觸發 | 例 |
|---|---|---|
| engine 主管線（KO／非 KO 兩分支） | **沒有 picker** 的招式 | 怨影娃娃｜垂吊（化隱、10 傷害） |
| effects `dealAttackDamageToTarget` → `fireDefenderOnDamaged`／`fireDefenderOnKO` | 有「若希望」picker 的招式、狙擊 | 詛咒娃娃｜玩偶捕捉 |
| 備戰 anywhere 型反擊 | 直呼 `EFF.dealAttackDamageToTarget(st, 0, benchIid, dmg, pool)` | 拖拖蚓ex｜快掃拳返 |

只測一條 ⇒ 另一條的突變會存活（v6.427 fable 審查實測：engine 兩分支、炸裂針、anywhere 全是安慰劑，補行為案例後才全殺）。
每條都要有**正對照**（一般攻擊方照常被反擊）與**特性消除正對照**（傳說的熔岩洞消掉化隱 ⇒ 反擊照放）。
⚠ engine 主管線在 KO 判定前可能已經改過 `defenderState`（果實減傷道具丟棄、damageReduceNextHit 消耗），守衛要有這類盤面（v6.522 Fable 抓到漏測）。

---

## 五、Rule 40：舊守衛因本版合法改動翻紅

判準只有一句：「它原本要守的意圖，本版有沒有破壞？」本輪實例：
- `test-burst-spine-ko-retaliation` 情境 1 斷言化隱的詛咒娃娃被炸裂針放 +60 —— **那正是本 bug**。
  意圖是「炸裂針經中央 helper 路徑也會觸發」⇒ 改在傳說的熔岩洞下跑（化隱被消除、沙鈴仙人掌是基礎不受影響），再補一條「化隱有效 ⇒ 0」。
- `test-v6202` 20e：engine 不再裸讀 `PASSIVE_KO_RETALIATION`／`'化隱'` ⇒ 兩條豁免變死條目，**依它的要求刪掉**（附註解說明）。
- `test-v6374` E10：呼叫點多傳一個參數 ⇒ 觀測點改成不含右括號的前綴，意圖（兩處都有接線、卡名 key）不變。
- `test-v6428` D1（v6.435）：判準搬到 leaf 模組 ⇒ 觀測範圍改成 engine＋leaf 兩檔，意圖（判準只有一份）不變。
- v6.471：新增 🧮 算式行讓 `test-v6260` 的 logCount（字串計數）多算 ⇒ 排除 🧮 行；最小盤面沒有 `log` 陣列讓 addLog 爆 ⇒ `test-kage-hide-holder-effective` 補 `log: []`；
  `test-v6364` A3a 的 engine log 樣板數哨兵門檻 120→100（log 收斂到 effects.ts，意圖＝防空真不變）。
- ⚠ 不可以放寬成「任意運算式」「|| true」；每次調整都要在註解寫明理由。

---

## 六、引擎是純函式：applyAction 不可改到傳入的舊 state（Rule 72）

- AI 試打（ai-eval 模擬）、樂觀更新、回放都依賴這條。
- 取陣列一律 `slice`，不可 `splice`／就地 push 原陣列（v6.435 FINISH_SETUP：`const prizes = player.deck.slice(0, 6); player.deck = player.deck.slice(prizes.length);`）。
- **detach 模式**（v6.437）：engine `USE_ABILITY` 與 effects `resolve-play-ability-prompt` 先把**發動特性的那一隻換成新物件**（新 state 的 active／bench 指向新物件）再交給特性函式
  ⇒ 特性函式就地改「自己那隻實體」只落在新 state；**不要逐張卡改**。新增其他「把實體交給卡片函式」的入口時照同一模式。
- 守衛 `test-v6437-no-input-mutation`：A1 AI 對 AI 每一步 `JSON.stringify` 前後比對；B1 全卡池 H/I/J 特性在戰鬥位／備戰逐一 USE_ABILITY（下限斷言 >150 張、接受 >60 次）；C1 喵喵ex 登場特性確認。

## 七、玩家層級冷卻的唯一判準（Rule 72）

- 卡面主詞是「**自己的寶可夢**」使出了X ⇒ 玩家層級（天仙石、渾沌匍匐）；判準只在 leaf `src/lib/game/player-attack-cooldown.ts` 的 `isPlayerLevelAttackOnCooldown`
  （engine re-export `ancientKey`，既有 import 不受影響）。copy-attack.ts 的 runtime import 只能是 leaf（import engine 會成環 ⇒ 模組層級 const TDZ）。
- 站長裁定：所有借招卡**不能借冷卻中的**天仙石；借來用的**不蓋章**（官方 L2002～2005）；**記憶螺旋使出**天仙石**會蓋章**。
- per-player 欄位一律 `{ p1, p2 }`（Firestore 拒收巢狀陣列）。

---

## 八、KO 獎賞修正與 log 的中央管線（Rule 79，v6.471～v6.473）

站長回報：傳說的山頂讓獎賞卡少 1 張，對戰紀錄卻寫「『影藏』啟動」（效果對、敘述錯）。
根因：engine 主傷害 KO 分支把影藏與傳說的山頂加進同一個 `prizeAdjust`，log 只看 `prizeAdjust < 0` 一律寫影藏；effects 側完全不寫。

- ⭐ **通則**：多個來源累加到同一變數，就不可以用單一名稱寫 log ⇒ 做成 `{label, delta, log}` 清單，加總與 log 用同一份資料，疊加時另印算式。
- **唯一出口**（effects.ts，哨兵 `v6471-ko-prize-modifiers`）：
  - `koDefenderSidePrizeModifiers({ boardState, koInst, koCard, typeInst?, ancientInst?, ancientFlagsState?, defenderIdx, atkCard, takerName, toolsJammed, pool })`
    ⇒ `{ mods: [{label, delta, log}], ancientJustUsed }`：道具（TOOL_PRIZE_BONUS 逐張寫道具名）→ 古舊能量 → 傳說的山頂 → 影藏（持有者卡名）。
  - `koPrizeFormulaLog(base, terms, final)` ⇒「🧮 獎賞卡：基本 2 張 -1（古舊能量） -1（傳說的山頂） = 0 張」，低於 0 註明（最少 0 張）。
  - engine 主傷害 KO 分支（哨兵 `v6471-engine-prize-mods`）與 `koPrizesAdjusted`（狙擊／多目標／指示物 KO 共用）都呼叫它。
    engine 各項讀的盤面刻意沿用舊版（傳說的山頂用造成傷害前的快照 `_v6471PeakTypeInst`、古舊能量用 KO 前快照＋`state` 旗標）⇒ 張數逐項不變。
  - 被 KO 者自身特性（鬆口氣）走 `koVictimAbilityPrizeAdjust`（回傳 `names` 給算式標出處）。
- log 寫法比照古舊能量（站長指定範本）：「來源（種類）：誰 … → 誰獲得的獎賞卡 ±N 張」。
- **脆弱蛻殼（對手拿不到獎賞）時**：攻擊方加成（多餘花粉／白蕾雅／巴貝娜與荷蓮娜）的「+N 張」不印（放在 `!preventPrizeAll` 區塊、算式之前）；
  奇跡之吻照擲（亂數序不變）但寫實際結果；**古舊能量的「每場 1 次」不算用掉**（站長裁定：觸發的是脫殼忍者的特性，不是古舊能量）。
- **寶可夢檢查階段（中毒／灼傷／揚沙）的昏厥不屬於任何回合**（站長裁定）⇒ 多餘花粉不 +N；那些路徑走 `prizesForKO`，不要改成 `koPrizesAdjusted`。
- 官方 Q&A（綠寶石風暴，v6.520）：招式傷害沒打倒、之後因招式效果（退化光線退化、拆加 HP 道具）才昏厥 ⇒ **不算受到招式的傷害而昏厥**（傳說的山頂不減獎；古舊能量依同一句措辭類推）。
- 只改敘述的版本要證明張數不變：守衛用 `git archive <BASE> src | tar -x` 解到暫存目錄另外打包 BASE 引擎，同一批盤面逐案比對張數與旗標（test-v6471／v6473 的寫法）。
- 新增 import 注意：effects.ts 從卡片模組多 import 一個符號會被 anti-pattern-lint O（反向 edge 白名單）擋 ⇒ 改用已安全 import 的符號（例：持有者卡名用 `hasEffectiveAbilityByInst` 找，不新增 export）。

---

## 九、收尾

- tsc 0 錯（`node node_modules/typescript/bin/tsc --noEmit -p .`）、anti-pattern-lint 綠。
- 新守衛 HEAD-FAIL：把 engine／effects／defense 換回 BASE（blob 或 `git archive`）實跑，逐條列紅（Rule 41，不整支 throw）；還原腳本動檔前先整檔備份。
- 自己做 ≥ 5 個突變（每個新分支至少一個；工具鏈錯誤不算殺），再派 fable 5.1 獨立審查（重大引擎改動）；審查結論一律自行重現，審查者「行為應改成 X」的建議先查判例。
- 暫存檔放 repo 外的 `E:\ptcg-tw-sim-local\`（舊 `__m6a/` 已搬到 `E:\ptcg-tw-sim-local\__m6a\`，不要在 repo 裡重建）。
- 部署（站長自己跑）：先 `update-tournament.bat`，再 `redeploy-oracle.bat`（都在 `E:\ptcg-tw-sim\oracle-admin\`）。

---

## 十、防止昏厥與空選擇的中央管線（v6.521～v6.523）

- 防止昏厥（倖存鍛鍊器＋結實／勤奮之心／堅忍之軀／不朽身軀）**只有一個套用點**：effects `applyPreventKo(state, inPlay, card, idx, isActive, dmg, pool, {kind, order, hp, toolsJammed})`；
  查表只在 `firstPreventKoTool`／`preventKoAbilityList`，`preventKoCandidates` 也用它們；順序只問 `preventKoOrderDecision(cand, chosen, canPause)`。
  engine 主管線 kind=null（存活分支自己用絕對值記受到的招式傷害）、成功時**只把新丟的卡接在 defenderState.discard 後面**（KO 判定前果實道具已丟進去，整份覆寫會弄丟果實——v6.522 Fable 抓到）。
- 官方 Q&A（深淵之瞳）：倖存鍛鍊器與不朽身軀同時可用由持有者選順序 ⇒ engine 回到攻擊前開 modal-choice（v6521-prevent-ko-order，沿用重試徽章的擲幣重播）；狙擊路徑無法暫停 ⇒ 一律先特性（設計決定，沒有判例）。
- engine RESOLVE_SELECTION 的空選擇有三道中央閘：v6.175（整批被消毒掉）、v6523-empty-payload-gate（真正空陣列＋minCount≥1＋不可取消＋宣告的 validIids 仍在該型別的候選區）、v6.331（modal-choice）；全部受 `RESOLVE_REJECT_STREAK_MAX=3` 保護不軟鎖。
  新 picker 卡面必選時宣告 `params.validIids`，閘才擋得住。舊守衛「送一次空選擇就驗結果」要改成連送到 pending 關閉再驗（Rule 40）。
- AI 的 active-energy-discard 候選走中央 `activeEnergyDiscardCandidates`（與 UI 同一支，四條路徑都套 validIids）。