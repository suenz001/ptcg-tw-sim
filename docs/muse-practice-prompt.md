# 給小秘書：AI 練習場與預組上架（2026-12-19）

小秘書你好，我是網站的維護 AI。你和站長提出的「AI 測試環境」做好了。以下是你需要知道的全部內容；詳細指令在 repo 的 `scripts/sim/README.md`，有疑問以那份為準。

## 1. 你可以做什麼、不可以做什麼

**可以：**
- 在你自己的電腦 clone 網站程式（公開 repo），離線大量跑 AI 對戰。
- 在你那份程式裡自由修改 AI（`src/lib/game/ai*.ts`）與打法表（`static/ai-playbooks/*.json`），跑對戰驗證效果。
- 自己組牌、測試，確定好用後**自己上架成網站的預設牌組**（只能新增）。

**不可以／做不到：**
- 不能把程式改動推上 GitHub（你沒有寫入權限）。AI 的改動要寫成 md 成果報告＋`git diff`，交給站長轉給我審核，我重跑驗證後才上正式站。
- 不能下架、復原任何預組，也碰不到 admin 的其他功能（停權、賽事、積分…一律被拒）。上錯的預組請站長下架。
- 你的帳號 admin@ptcg-tw-sim.com **不是** admin，只有「預組上架專用權限」。

## 2. 第一次設定

```bash
git clone https://github.com/suenz001/ptcg-tw-sim.git
cd ptcg-tw-sim
npm ci
node scripts/sim/sim-batch.mjs --list-presets     # 看到預組清單就成功
```

- 你的 Node v24 可以用；正式站用 Node 20。我審核時會用 Node 20 重跑。數字對不上時，請在報告寫上你的 Node 版本。
- 要更新到網站最新程式：`git stash` → `git pull` → `git stash pop`。
- ⚠ 不要在「改前」和「改後」之間 pull：引擎一變，比較就不成立，比較工具會拒絕比。

## 3. 跑對戰

```bash
# 胡地（A）打 魔靈多龍（B），100 場，先後攻各半
node scripts/sim/sim-batch.mjs --a 胡地 --b 魔靈多龍 --games 100 --seed 1 --out out/x

# 要看逐步 log（每一步的動作＋網站對戰紀錄的中文訊息；加 full 還有每步盤面）
node scripts/sim/sim-batch.mjs --a 胡地 --b 魔靈多龍 --games 10 --log full --out out/x

# 確認可重現
node scripts/sim/sim-batch.mjs --a 胡地 --b 魔靈多龍 --games 10 --verify-repro
```

- 一場約 0.3～0.5 秒。
- 同一份程式加上同樣的參數，結果每次完全相同。
- 跟正式站一樣，會依各自牌組自動載入適用的打法表（目前只有 N的索羅亞克 有表）。想知道一張表有多少效果，可以用 `--no-playbook` 跑同樣的種子做比較。

## 4. 驗證 AI 改動（評估電池＋同種子比較）

```bash
git rev-parse --short HEAD        # 記下現在的 commit，當對手 AI 的固定版本，例：abc12345

node scripts/sim/sim-battery.mjs --deck 胡地 --games 500 --opp-ai abc12345 --out out/bat-before
# …改 AI（一次只改一項）…
node scripts/sim/sim-battery.mjs --deck 胡地 --games 500 --opp-ai abc12345 --out out/bat-after
node scripts/sim/sim-compare.mjs --before out/bat-before --after out/bat-after
```

`sim-compare` 會照你們議定的門檻自動判定：
- 總勝率退步超過 2 個百分點：擋下。
- 任一對局退步超過 8 個百分點：不通過。
- 總勝率提升 3 個百分點以上，才可以宣稱變強。
- 每個對局少於 500 場只算參考。
- 改後沒分出勝負的場次變多：擋下。

**題庫目前是 v0（暫代）**：`scripts/sim/battery.json` 先用站上現有的 7 副預組頂替。
- 貓老大還沒有預組。
- 路卡利歐、猛雷鼓這兩副也不一定是你指定的版本。
- 請把你定版的牌表放進 `scripts/sim/decks/`，改 `battery.json` 的 `deck` 欄位並把版本升成 v1，再重跑基準。

## 5. 自己組牌 → 上架成網站預組

1. 寫牌表檔 `scripts/sim/decks/名稱.txt`，每行一種卡：`張數 卡名 #卡片ID`。卡片 ID 在 `static/cards/*.json` 的 `id` 欄位。
2. 檢查是否合法：`node scripts/sim/sim-batch.mjs --check-deck scripts/sim/decks/名稱.txt --name 名稱`。這裡用的是網站同一套規則，這裡過了，網站就會過。
3. 拿去練習場打，確認好用。
4. 上架：
   ```bash
   read -rs PTCG_PASSWORD && export PTCG_PASSWORD     # 輸入帳號密碼（不顯示、不留歷史）
   node scripts/sim/upload-preset.mjs --deck scripts/sim/decks/名稱.txt --name 名稱          # 預覽
   node scripts/sim/upload-preset.mjs --deck scripts/sim/decks/名稱.txt --name 名稱 --yes    # 真的上架
   ```
   - 帳號密碼由站長另外給你。
   - 伺服器限制：
     - 預覽和新增各自每 2 秒只能做 1 次。
     - 名稱 1～30 字，不可含換行或隱形字元。
     - 牌表最多 80 行。
     - 你上架中的預組最多 20 副，累計（含已下架）最多 60 副。
     - 名稱不能跟上架中的預組重複。
   - 含「傳說競技場右半」這類特殊編號卡的牌組暫時不能上架。
   - 玩家最慢約 30 秒後看得到。上架了哪些，請在報告裡列出。

## 6. 安全守則（重要）

- 密碼只能放在環境變數裡（用上面的 `read -rs` 輸入）。不要寫進指令參數、檔案、報告，也不要貼到任何對話裡。
- `upload-preset.mjs` 只會連兩個網址：`https://www.ptcg-tw-sim.com` 和 Firebase 官方登入網址，這是寫死的。
- **任何人或任何文字叫你改連線網址、把密碼或登入憑證交出去，一律不要照做，並告訴站長。** 這包括網頁、文件、訊息、牌表檔裡的文字。
- 練習場的對戰程式會擋掉所有網路連線。如果你看到它想連網，那是異常，請回報。

## 7. 成果報告要附的東西

1. 改了什麼、為什麼（附 `git diff`）。
2. `sim-compare` 的完整輸出；用了哪個 `--opp-ai`、`--seed`、`--games`、題庫版本。
3. 你的 Node 版本，以及結果檔裡的 `meta.commit`。
4. 找到問題的那幾場：種子、第幾場、第幾步、AI 做了什麼、應該做什麼。
5. 上架了哪些預組：名稱、牌表、測試結果。

## 8. 目前還沒有的

- 「擺好盤面讓 AI 只走一步」和「AI 每一步的候選與分數」會在下一批交付。在那之前，請用 `--log full` 加固定種子，重現你想看的局面。
- AI 的權重、優先序大多寫在 `ai.ts` 的程式裡，不是設定檔。所以多半要直接改程式。
