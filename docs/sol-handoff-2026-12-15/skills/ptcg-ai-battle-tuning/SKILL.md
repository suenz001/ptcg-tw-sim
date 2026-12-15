---
name: "ptcg-ai-battle-tuning"
description: "強化 ptcg-tw-sim 本機對戰 AI（ai.ts、ai-eval.ts、ai-gust.ts、ai-slowking.ts 等）或做 AI 量測（eval-ai-pool、selfplay、diag-ai-*）時使用：量測紀律、動作否決守則、必備正對照與守衛坑。"
---

# ptcg-tw-sim 本機對戰 AI 強化工作流

權威：`IRON_RULES.md` **Rule 72、Rule 73**；專案文件 `claude/AI對戰強化-執行紀錄.md`（每批結束更新）。
搭配 `ptcg-engine-change-wiring`（動 engine 時）、`ptcg-full-suite`、`ptcg-bundle-handoff`。**思考、註解一律繁體中文。**

## 一、紀律（站長定的，不可違反）

- 只做**結構上對戰無關**的改動；**不做**加權總和、多層前瞻、RL。
- AI **不讀**對手手牌、牌庫順序、蓋著的獎賞。
- 離線評估**只能否決不能認可**：看對手池矩陣的**最低格**，不看平均；不從小樣本下結論；分清「決策／預組／卡池」問題。
- 玩家端有改動就 bump 版本；工作一路做到跑完才停，產品方向問題留到最後一起問。
- 重大修改送 fable 5.1 獨立審查＋複審；審查結論一律自行重現。

## 二、量測

```bash
node scripts/eval-ai-pool.mjs --seeds 50 --save docs/ai-eval/pool-baseline-vNNNN.json   # 在「上一版」worktree 重跑自身基準
node scripts/eval-ai-pool.mjs --seeds 50 --compare docs/ai-eval/pool-baseline-vNNNN.json
node scripts/eval-ai-selfplay.mjs 400
node scripts/diag-ai-gust.mjs      # 老大的指令：打出數、打出後打倒率
node scripts/diag-ai-retreat.mjs   # 撤退換人：依撤退費分組的效果
```
- **量測期間不可改 src**（中途改碼會讓結果不可信）⇒ 要改就先 `pkill -9 -f '^node scripts/eval-ai'`（錨定開頭，別殺到自己的 shell）再重跑。
- 參考數字（v6.437）：老大的指令打出後打倒 88.5%；selfplay 54.1%；附能量 memo 約佔 AI 時間 9% ⇒ 不值得做；撤退門檻 60 維持。

## 三、中央函式地圖

- `ai-eval.ts`：`bestNowOutcome`／`bestNowOutcomeOf`（WeakMap 快取，key＝`turn|log.length`，配對 seed）、`betterOutcome`／`clearlyBetterOutcome`、
  `actionWeakensAttackThisTurn`（訓練家／特性會不會讓本回合最佳攻擊變差）、`isInSimResolve`（模擬中不可再遞迴規劃）。
- `ai-gust.ts`：`planGust`／`gustWorth`／`gustTargetOutcomes`／`bestGustOutcome`／`plannedGustTarget`／`isGustSupporter`。
- `copy-attack.ts`：`enumerateCopyAttacks`／`copyAttackCandidates`（已排除玩家層級冷卻）／`copyAttackCooldownNote`。
- `player-attack-cooldown.ts`（leaf）：`isPlayerLevelAttackOnCooldown`。
- AI 試打依賴「`applyAction` 不改傳入的舊 state」（Rule 72）；新特性若讓 `test-v6437-no-input-mutation` 紅，照它修。

## 四、「AI 不做某動作」類改動的必備正對照

動作**本身**就擊倒／取獎／進化的，**不可以**被否決：
- 咒詛炸彈（特性直接擊倒）、神奇糖果（進化後才打得出）、純抽牌特性（評估雜訊不可擋）—— fable 審查 v6.437 的三個必須修。
- plan 與 selector 必須讀同一份（`plannedGustTarget`）：擲幣招下兩邊各算一次會選到不同目標；跨回合的規劃要過期。
- 取捨要先告訴站長（例：v6.437 起戰鬥位打得倒時，AI 不為保命換下受傷主力 —— 站長已接受）。

## 五、守衛的坑（本輪實際踩過）

- 比對 pendingSelection 一律比 **effectKey**（天仙石回手是 `sylveon-skystone-bounce`，比中文字面＝安慰劑）。
- 測資要讓「兩條路徑給出不同答案」：傷害序與獎賞序相同時，換一個判準的突變會存活（改用 190 傷害的 reshi 那種盤面）。
- 否定型前提盤面要先斷言成立（「戰鬥位打不倒」就要真的打不倒；V9 第一版恆綠）。
- 靜態掃描只掃呼叫 ⇒ 改成行為驗證＋pattern 掃描雙保險（N2→N3）。
- 突變 runner：**工具鏈錯誤不算殺**；HEAD-FAIL 還原腳本動檔前**先整檔備份**（曾把 ai-gust.ts 截成空檔）。
- 全套在 CPU 競爭下 `test-evolve-iid-regression` 會 exit 124 ⇒ 單獨重跑，不是守衛壞。

## 六、收尾

更新 `claude/AI對戰強化-執行紀錄.md`（版本、量測表、裁定、另案）→ 照 `ptcg-bundle-handoff` 交接 → 請站長先 `update-tournament.bat` 再 `redeploy-oracle.bat` → curl 驗 changelog 第一則。