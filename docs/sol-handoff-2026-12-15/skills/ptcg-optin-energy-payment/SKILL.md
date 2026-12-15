---
name: "ptcg-optin-energy-payment"
description: "ptcg-tw-sim 卡面「若希望，放回／丟棄 N 個能量…」付能量型招式（含借招、AI 自動付款）的分型、中央管線與站長裁定；改這類招式或玩家回報按不下確認時使用。"
---

# 「若希望＋付能量」招式：先分型，再走對的中央管線

適用：ptcg-tw-sim（E:\ptcg-tw-sim）H/I/J 標卡片。卡片事實只查 `static/cards`（台灣官方中文卡面），規則只查 `PTCG RULES/PTCG_RULES.md`；不確定就問站長，不可自己猜。

## 第一步：分型（兩型，管線不同）

| 型 | 卡面句型 | 管線 | 代表卡 |
|---|---|---|---|
| A 加傷／狀態型 | 「若希望，將 N 個能量丟棄（放回），增加 X 點傷害／使其麻痺」 | v5.992 `PreDiscardSpec.optInPay` ＋ `resolveOptInPayment`（effects.ts） | 巨金怪｜金屬之錘、超級甲賀忍蛙ex｜忍者飛旋、災難衝擊、時間爆炸、狂暴噴射、叢林鞭打 |
| B 「這個情況下」全有或全無型 | 「若希望，選擇 N 個能量放回…。**這個情況下**，〔追加效果〕」 | v6.456 `PreDiscardSpec.optInThreshold` ＋ `preDiscardOptInThreshold(spec, 可付單位)` | 厄鬼椪 水井面具ex｜激流水泵（H/I/J 目前唯一） |

| C 「這個情況下」要真的完成型（站長裁定 2026-11-26） | 「若希望，〔丟棄 1 個能量／給對手看過某張手牌〕。**這個情況下**，〔追加效果〕」且沒有 B 型的「N 個放回」門檻語意 | regPre 記下「這次真的付了」（`state._attackOptInPaid`，用完即清）→ regPost 只在有記號時發動；手牌揭示型走 `registerHandRevealAttack` | 連擊武道熊師｜水流連打、沼王｜熱血頭擊（M7） |

其餘「選擇 N 個能量丟棄」必付型走 v5.998 `effectivePreDiscardMin`；拿**對手**能量的（反轉之風、上搗角擊…）不是付出型。

## C 型規則（站長裁定 2026-11-26，鐵律 Rule 94）
- 站長原話：「卡片上有特別寫【這個情況下】，就表示要滿足條件，因此沒有完成前面的條件，就不能追加效果」。
- 玩家選擇不做、或身上沒有可付的能量 ⇒ **沒有追加效果**（不適用 B 型的「0 能量門檻 0」裁定，那是激流水泵「放回 N 個」型的官方判例）。
- 新卡遇到「這個情況下」先比對卡面屬於 B 型還是 C 型；不確定就問站長，不可以自己類推。
- 守衛範例：test-v6672-m7-release B14（付 ⇒ 備戰 40、能量離身；不付 ⇒ 0、能量留著；突變「不看是否付費」會紅）。

## A 型規則（站長裁定 2026-07-20，比照金屬之錘官方 QA）
- opt-in 一律可選（0 或不足也可）；付得出多少付多少；固定加傷／狀態**全額給**（付出與效果是獨立事件）。
- 防作弊：opt-in 送短少 iids 時 **auto-top-up**（玩家 iids 優先、不足自動補足）。
- 平穩境地擋回手：能量留身、加傷照給（v5.994）。

## B 型規則
- 實際門檻 = `min(N, 這次出招者身上可付能量單位)`：官方——不足 N 個時放回全部也算「這個情況下」（PTCG_RULES §17.25.F；搜判：狐大盜 2 惡能量借激流水泵 ⇒ 放回 2、備戰 120）。
- **站長裁定 2026-09-30：身上 0 個能量 ⇒ 門檻 0，不用放回也照打追加效果，維持這樣**。判例＝呆呆王「耀閃挑戰」借巨金怪「金屬之錘」的官方 QA（0 個鋼能量也 +150）。
- 門檻只有一份：**引擎** `_hydroPumpRequired`（v155_attacks.ts）、**畫面** `_computeExactRequired(spec)`（game/+page.svelte 兩個開窗點）、**AI** 自動付款（ai.ts）三端都呼叫 `preDiscardOptInThreshold`。畫面不可以認招式名、不可以寫死 3。
- 可付單位用 `getEnergyDiscardUnits`（能量單位，不是張數），算**實際出招的寶可夢**（借招＝借用者）。AI 取 spec key 用 `getEffectiveAttacks` 的 `sourceCardName`，付款取最小組合（由大到小＋去多餘）。
- 門檻為 0 時畫面不顯示「不啟用」（兩鈕結果相同）；確認鈕文字「目前 x/需 y」用能量單位。

## 借招
- 揮指／欺詐／試著模仿／耀閃挑戰／技能大盜／高傲指令一律走 `dispatchBorrowedAttack` 帶出被借招式的 `ATTACK_PRE_DISCARD_CHOICE`，禁止 UI fast-path 繞過（v5.992）。

## 守衛（這一族最容易寫成安慰劑）
- 只驗中央函式回傳值＝安慰劑（fable 抓過）。必須驗：①引擎完整流程（applyAction → RESOLVE_SELECTION）；②三個消費點都呼叫中央述詞（靜態，HEAD-FAIL 對上一版）；③AI 行為（單位不是張數、最小組合）。
- 出招費用擋住 0 能量情境時，直接呼叫已註冊的 `ATTACK_PRE`／`ATTACK_POST`（引擎出招也是呼叫這兩支），例：test-v6456 B4。
- 每條判準逐一突變確認會紅（寫死 3、門檻至少 1、AI 還原舊版、用張數比）。
- 參考守衛：`test-optin-pay-what-you-can.mjs`（A 型）、`test-v6456-optin-threshold-central.mjs`（B 型）、`test-copy-attack-borrowed-choice-guard.mjs`（借招）。

## 收尾
- 動引擎＋畫面＋AI ⇒ 站長跑 `redeploy-oracle.bat`，錦標賽伺服器也打包引擎 ⇒ 建議 `update-tournament.bat`（部署 bat 由站長自己跑）。
- IRON_RULES Rule 75（B 型）、Rule 94（C 型）有同內容。