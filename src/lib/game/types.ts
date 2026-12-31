/**
 * PTCG 對戰引擎 — 型別定義
 *
 * 設計原則：
 * - GameState 是純資料（no methods），引擎函式是純函式
 * - 每個動作產生新的 GameState，方便日誌回放與未來 Firestore 同步
 * - 卡片效果（招式、特性、訓練家）預留 EffectScript 插槽，M3/M4 逐步填入
 */

import type { EnergyType } from '$lib/cards/types';

// ── 遊戲階段 ────────────────────────────────────────────────────────────────

/** 整局遊戲的大階段 */
export type GamePhase =
  | 'setup'      // 雙方同時選出場寶可夢 + 備戰
  | 'playing'    // 正式對戰輪回
  | 'game-over'; // 遊戲結束

/** 正式對戰時，每個回合的小階段 */
export type TurnPhase =
  | 'draw'   // 抽牌（每回合開始）
  | 'main'   // 主階段：附加能量、打出訓練家、進化、撤退…
  | 'end';   // 回合結束清理

// ── 卡片實例 ────────────────────────────────────────────────────────────────

/** 場上或手牌中的一張卡的「執行期實例」（與 Card 資料庫記錄分離） */
export interface CardInstance {
  /** v5.926 效果昏厥標記：markFaintByEffect 設；sanityKOSweep 據此傳 byDamage=false，使「因招式的傷害而昏厥」型復仇招式不誤觸發 */
  _faintByEffect?: boolean;
  /**
   * v6.037 效果昏厥的「來源名稱」（招式／特性名，例：'擊斃'、'咒詛炸彈'）。
   * 用途：sanityKOSweep 是所有效果昏厥的**共同收斂點**，但它原本一律寫
   *   「⚠️ 系統擊倒檢查：… 被擊倒」—— 那是**兜底機制的名字**，玩家看到會以為是
   *   系統異常／bug，而不是「這是我剛用的招式的正常效果」。帶上來源後就能寫成
   *   「擊斃：米立龍 被昏厥！…」，同時讓「系統擊倒檢查」回歸它真正的意義：
   *   **只在沒有任何卡片標記來源的 zombie KO 時出現**（那才是真的該警覺）。
   * ⚠transient：離場一律被 toBareCard 白名單裸化清掉（v5.993 起白名單不漂移）。
   */
  _faintReason?: string;
  /** 本場遊戲唯一 ID（每張卡不同，即使同名） */
  iid: string;
  /** 對應 Card.id（用來查牌庫資料） */
  cardId: string;
  /** 傷害計數器（寶可夢用） */
  damage: number;
  /** 附加的能量牌（iid 列表，附在寶可夢上） */
  energyAttached: CardInstance[];
  /** 附加的道具牌（iid，M4 實裝） */
  toolAttached?: CardInstance;
  /**
   * v3.20：第 2 張以上的「寶可夢道具」卡（最多 1 張，使總道具數 = 2）。
   * 由「洛托姆ex｜多重轉接」特性開啟 — 名字含「洛托姆」的自方寶可夢可附 2 張道具。
   * 主道具放 toolAttached（保留 200+ 既有引用），溢出進此 array。
   * 特性消除（離場/初始化/監視塔等）時，extraTools 全部丟到棄牌區。
   */
  extraTools?: CardInstance[];
  /** 進化來源的 iid（用來驗證是否可進化） */
  evolvedFromIid?: string;
  /**
   * v5.878：獎賞卡「翻到正面」狀態。克雷色利亞｜弦月光芒可將自己 1 張獎賞卡翻到正面，
   * 維持到對戰結束（正面朝上的獎賞卡對雙方公開）。取獎賞時若存在 faceUp 獎賞，玩家可
   * 選擇要不要取走那張已知的卡（見 engine TAKE_PRIZES / take-prize-choose）。
   * 只在 player.prizes 上有意義；進入手牌後會被剝除。
   */
  faceUp?: boolean;
  /** 下一次被攻擊時傷害 -N（攻擊後自動清除），用於「下回合受傷減 N」效果。
   *
   * v3.22 重要：此旗標僅由 **defender 端** 消耗（即「這隻寶可夢下次被打時 -N」）。
   * 「對手下次出招 -N」（叫聲/吠/咆哮 系列卡）改用獨立旗標 `nextOwnAttackPenalty`
   * 設給對手 active，避免兩端共用同一 field 導致：自己用招式設下「下次被打 -N」後，
   * 若對手回合沒攻擊 → 自己下回合出招時被 attacker-side check 誤消耗 → 自己招式 -N。
   * （bug 案例：超級雷電獸ex 閃光射線 -100 + 對手沒攻擊 → 下回合自己第一招也 -100）
   */
  damageReduceNextHit?: number;
  /** v3.22：自己下一次攻擊時招式傷害 -N（攻擊後自動清除）。
   * 用於 attacker-side debuff（黑魯加｜大聲咆哮 -100 / 嘎啦嘎啦｜叫聲 -40 /
   * 超級火炎獅ex｜吠 -50 等「對手下回合招式傷害 -N」效果）。
   * 由 defNextAtkReducePost 等 helper 設給對手 active，當對手變成 attacker 時，
   * engine.ts attack pipeline 會檢查 attacker.active.nextOwnAttackPenalty 並消耗。
   */
  nextOwnAttackPenalty?: number;
  /**
   * v2.382：超級呆殼獸ex｜殼捲風旋轉 — 下次受招式傷害時，對攻擊方放 N 個指示物（= N×10 damage）。
   * 一次性 flag，消費後清除。卡面語意「下個對手回合」 — 自己下回合無法被攻擊，
   * 所以等同於「下次受招式時觸發」。
   */
  retaliateCountersOnNextHit?: number | 'mirror'; // v5.979 'mirror'=藏瑪然特強大猛擊(放與實際受傷相同數值)
  /** 下一次輪到自己行動時不能撤退（老匠、關節技等），行動後清除 */
  cantRetreatNextTurn?: boolean;
  /** 受到「下次使用招式前擲硬幣，反面則失敗」類效果的預約擲幣數。 */
  attackFailureFlipCountPending?: number;
  /** 本回合使用招式前需擲硬幣的數量；只要出現反面，招式失敗。 */
  attackFailureFlipCountThisTurn?: number;
  /** 托戈德瑪爾ex｜尖尖回轉：下個自己的回合若再用此招式 +80。 */
  pointySpinNextTurn?: boolean;
  pointySpinThisTurn?: boolean;
  /**
   * 進化鏈：下層被進化掉的 CardInstance 堆疊（由底到頂，不含當前卡）。
   * - 被擊倒時要一併進棄牌區（PTCG 官方規則）
   * - UI zoom modal 顯示進化鏈並可點擊檢視每張
   * 每個元素不保留 energyAttached/toolAttached（已繼承給頂層）。
   */
  evolvedFromStack?: CardInstance[];
  /** 特殊狀態（M4 實裝） */
  status?: SpecialCondition;
  /** 強化中毒每次寶可夢檢查放置的傷害量；未設定則一般中毒 10。 */
  poisonDamagePerCheckup?: number;
  /** v5.679：此寶可夢因【混亂】自傷時放置的傷害指示物數（預設 3=30；電燈怪錯亂閃光=8=80）。 */
  confusionSelfDamageCounters?: number;
  /**
   * v5.295 重新整理 PTCG 規則（手冊 line 130/415）:
   *   - 行動類 (asleep/paralyzed/confused) 三者互斥 (同樣翻卡標記)
   *   - 傷害類 (poisoned/burned) 可共存 (不同 marker)
   *   - 行動類 + 傷害類 可共存
   * 最大組合: 行動類 1 + 中毒 + 灼傷 = 3 並存 → 需要 3 個槽
   *
   * v2.163 (舊): status + secondaryStatus 雙槽 (容不下中毒+灼傷+混亂)
   * v5.295 (新): + tertiaryStatus 第三槽
   *
   * 約定:
   *   - 行動類永遠在 status (互斥替換)
   *   - poisoned/burned 在 secondaryStatus + tertiaryStatus 任一 (找空槽)
   *
   * Engine checkup (中毒/灼傷): 掃 status + secondaryStatus + tertiaryStatus 三槽
   * 攻擊前的睡眠/麻痺/混亂判定: 只看 status (行動類永遠主格)
   */
  secondaryStatus?: SpecialCondition;
  /** v5.295: 第三個特殊狀態槽 (允許中毒+灼傷+混亂三者並存) */
  tertiaryStatus?: SpecialCondition;
  /**
   * 本回合剛從手牌打出到備戰區（PLAY_BASIC），不可進化。
   * 在 END_TURN 時清除。
   */
  justPlaced?: boolean;
  /**
   * 本回合剛從手牌打出放置。
   * 用於區分 Setup 或牌庫特召（不具備此 flag），以判定部分特性（如狂挖、經驗法則）。
   * 在 END_TURN 時清除。
   */
  playedFromHand?: boolean;
  /**
   * 本回合已進化過，不可再次進化。
   * 在 END_TURN 時清除。
   */
  evolvedThisTurn?: boolean;
  /**
   * v4.43：本回合這個 CardInstance（依 iid）的 damage 是否曾減少（= 回血過）。
   * 由 engine markHealsByDamageDecrease 在 applyAction 結尾偵測：對每個 iid 相同的
   * 寶可夢，若 prev.damage > next.damage → 設此 flag = true（只設不清）。
   * 在擁有者 END_TURN 時統一 reset（透過 clearTurnFlags）。
   * 用途：霸王花|活潑鮮花、沙鈴仙人掌|活潑針 等「若這隻寶可夢恢復了 HP +N」類條件。
   */
  healedThisTurn?: boolean;
  /**
   * 本回合無法使用招式（UI 反白禁按）。
   * 由 cantAttackPending 在「擁有者下個回合開始」時自動 promote 而來，
   * 並在該回合 END_TURN 時清除。
   */
  cantAttackThisTurn?: boolean;
  /**
   * 招式效果剛打出時設下的「下個自己回合無法使用招式」預約旗標。
   * 在 END_TURN 切換到擁有者下個回合時，自動 promote 為 cantAttackThisTurn。
   * 設於 ATTACK_POST 階段（攻擊方或防守方皆可）。
   */
  cantAttackPending?: boolean;
  /**
   * 本回合已使用過特性（每回合限 1 次主動特性）。
   * 在 END_TURN 時清除。
   */
  abilityUsedThisTurn?: boolean;
  /**
   * 本回合此寶可夢使用招式時，base damage +N（在 weakness 之前套用）。
   * 由 damageBonusPending 在「擁有者下個回合開始」時自動 promote 而來，
   * 並在該回合 END_TURN 時清除。
   */
  damageBonusThisTurn?: number;
  /**
   * 招式效果剛打出時設下的「下個自己回合招式 +N 傷害」預約旗標。
   * 在 END_TURN 切換到擁有者下個回合時，自動 promote 為 damageBonusThisTurn。
   */
  damageBonusPending?: number;
  // >>> v6414-attack-scoped-bonus
  /**
   * ⭐⭐⭐v6.414：**招式限定**的下回合加傷／傷害覆寫。
   *
   * 【為什麼要分開】卡面其實有兩種寫法，站內先前全部寫成同一種（通用加傷）：
   *   ・通用（4 張）：「在下個自己的回合，這隻寶可夢**使用的招式**，對對手的戰鬥寶可夢
   *     造成的傷害『+N』點。」—— 大電海燕｜風力充能、樹枕尾熊｜晚安敲擊、
   *     戰槌龍ex｜亂暴錘、頓甲｜接二連三。
   *   ・**招式限定**（5 張）：「在下個自己的回合，這隻寶可夢**「某招」**的傷害『+N』點。」
   *     —— 巨金怪｜彗星拳 +60、路卡利歐ex｜龍捲風猛攻 +100、桃歹郎｜糬猛攻 +50、
   *     美洛耶塔ex｜回聲 +80；以及步哨鼠｜聚氣（「必殺門牙」的傷害**改為**「240」點）。
   *
   * 站內先前把後者也寫成通用加傷 ⇒ **改用別的招式也會吃到加傷**（玩家可見的錯誤）。
   * 這兩個欄位與 `damageBonusPending` / `damageBonusThisTurn` **配對存在**：
   * 有值 ⇒ 只有招式名相符時才生效；沒有值 ⇒ 通用（行為與 v6.413 完全相同）。
   */
  damageBonusPendingAttackName?: string;
  /** 由 `damageBonusPendingAttackName` 在擁有者下個回合開始時一併 promote 而來。 */
  damageBonusThisTurnAttackName?: string;
  /**
   * ⭐v6.414：步哨鼠｜聚氣 —— 卡面是「傷害**改為**『240』點」，不是「+N」。
   * 先前站內用 `damageBonusPending: 160` 逼近（80+160=240），註解自承「簡化：所有招式都 +160」。
   * ⚠ 那是兩重錯誤：① 別的招式也吃到 +160；② 「改為」是**覆寫**，不該再與其他加成相加。
   */
  damageOverridePending?: number;
  /** 與 `damageOverridePending` 配對的招式名（覆寫一律是招式限定的，沒有通用版卡面）。 */
  damageOverridePendingAttackName?: string;
  /** promote 後的覆寫值（在該回合 END_TURN 清除）。 */
  damageOverrideThisTurn?: number;
  /** 與 `damageOverrideThisTurn` 配對的招式名。 */
  damageOverrideThisTurnAttackName?: string;
  // <<< v6414-attack-scoped-bonus
  /**
   * v2.69 超級赫拉克羅斯ex｜重裝角擊 — 累計上個對手回合此寶可夢受到的招式傷害。
   * 在每次 ATTACK 對 defender 結算後 +baseDamage；於 defender 自己回合的 END_TURN 時清為 0。
   * 攻擊方 PRE 階段讀取此值用於 +N 計算。
   */
  damageTakenLastOppTurn?: number;
  /**
   * v2.69 雙彈瓦斯｜瘋狂炸彈 — 本回合與上個自己回合此寶可夢使用的招式名稱。
   * - attackUsedThisTurn：ATTACK_POST 結算後寫入
   * - attackUsedLastSelfTurn：於攻擊方自己 END_TURN 時 promote thisTurn → lastSelfTurn
   *   並清除 thisTurn（若本回合未攻擊則 lastSelfTurn 變 undefined）
   */
  attackUsedThisTurn?: string;
  attackUsedLastSelfTurn?: string;
  /**
   * v2.69 帕奇利茲｜麻痺門牙 — 設於受擊寶可夢 (defender)；下個對手回合此寶可夢
   * 收到對手附加能量時自動放 8 個傷害指示物（80 點）。於 defender 自己回合
   * END_TURN 時清除。
   */
  paralyzeFangPending?: boolean;
  /**
   * v2.69 火箭隊的臭泥｜浸蝕污泥 — 設於受擊寶可夢 (defender)；於 defender 自己回合
   * END_TURN 時將其昏厥（damage = HP）。於該 END_TURN 觸發後清除。
   */
  koAtMyNextEndOfTurn?: boolean;
  /** v2.78 冰伊布｜滲透寒氣 — 於擁有者 END_TURN 時，自動為此寶可夢加上 N 點傷害。觸發後清除。 */
  damageAtMyNextEndOfTurn?: number;
  // ⭐v6.538：immuneToAttackEffectsNextTurn／ThisTurn（骨紋巨聲鱷｜純樸）退休 —— 純樸改為特性。
  /** v2.78 轟擂金剛猩｜鼓擊 — 下回合招式所需 +N【無】，撤退所需 +N【無】。 */
  attackCostIncreaseColorlessNextTurn?: number;
  attackCostIncreaseColorlessThisTurn?: number;
  retreatCostIncreaseNextTurn?: number;
  retreatCostIncreaseThisTurn?: number;
  /** v2.78 引夢貘人｜白日夢 — 下回合對手附能量於此 → 對手回合結束。 */
  endTurnOnOppAttachEnergyNextTurn?: boolean;
  endTurnOnOppAttachEnergyThisTurn?: boolean;
  /** v2.78 密勒頓｜防護代碼 — 下回合不受帶指定 tag 的 ex 招式傷害。離開戰鬥場時清除。 */
  immuneToExAttackTagNextTurn?: string;
  immuneToExAttackTagThisTurn?: string;
  /** v2.78 智揮猩｜掌握弱點 — 下回合此寶可的弱點屬性改為指定值（如【無】）。 */
  weaknessOverrideTypeNextTurn?: string;
  weaknessOverrideTypeThisTurn?: string;
  /**
   * 自己寶可夢下個自己回合不可撤退（懶人獺 悠哉）。
   * 設於 ATTACK_POST，於擁有者下回合開始（nextIdx promote）時變成 cantRetreatNextTurn=true，
   * 於該回合 END_TURN 照 clearCantRetreat 規則清除。
   */
  cantRetreatPendingSelf?: boolean;
  /**
   * 本回合剛從備戰區被放置於戰鬥場（RETREAT 交替、SEND_NEW_ACTIVE 送出新戰鬥寶可夢、
   * 或其他將備戰寶可夢移到戰鬥場的效果）。
   * 由 ATTACK_PRE 用來判斷「在這個回合，若從備戰區將這隻寶可夢放置於戰鬥場」條件。
   * 在 END_TURN 時清除（僅在擁有者的回合結束時）。
   * 設此旗標的進入點：RETREAT、SEND_NEW_ACTIVE。
   */
  movedToActiveThisTurn?: boolean;
  /**
   * ⭐v6.496：這一次「從備戰區放置於戰鬥場」已經詢問過上場時特性（振翅高飛／金屬之路／潔淨支援）。
   *   tryPromptPromoteActive 詢問時設 true；離開戰鬥場（CLEAR_ON_EXIT_FLAGS）與回合結束（clearTurnFlags）清除。
   *   ⇒ 同一次放置只問一次（選「不使用」也不再問）；換下再換上會再問（站長裁定 3）。
   */
  promoteAbilityAsked?: boolean;
  /**
   * 跨回合「下個對手（設此旗標的攻擊方）回合本卡受到招式傷害 +N」。
   * 例：超音波幼蟲｜刺耳聲 → 對手下個自己回合，打這隻 +50。
   * - 攻擊方在 ATTACK_POST 設於對手的 active（若仍存在）
   * - 於擁有者下個 END_TURN（= 對手下回合開始前）promote 為 takeExtraDamageThisTurn
   * - 在攻擊方（此卡擁有者的對手）下個 END_TURN 時清除
   */
  takeExtraDamageNextTurn?: number;
  /**
   * 本回合此卡受到招式傷害 +N（由 takeExtraDamageNextTurn promote 而來）。
   * 在對手（攻擊方）的 END_TURN 時清除。
   */
  takeExtraDamageThisTurn?: number;
  /**
   * 卡片層級「下回合此卡無法從手牌附加能量」預約旗標（晶光花｜侵蝕碎塊）。
   * 於擁有者下個 END_TURN 時 promote 為 cantAttachEnergyThisTurn。
   */
  cantAttachEnergyNextTurn?: boolean;
  /**
   * 本回合此卡無法從手牌附加能量（由 cantAttachEnergyNextTurn promote 而來）。
   * 在擁有者 END_TURN 時清除。
   */
  cantAttachEnergyThisTurn?: boolean;
  /**
   * 跨回合「若此卡在攻擊方下個回合被 KO，則 +N 張獎賞卡」預約旗標（蝶結萌虻｜多餘花粉）。
   * 由攻擊方在 ATTACK_POST 設於對手 active；於擁有者下個 END_TURN promote 為 ThisTurn。
   */
  deferredPrizeBonusNextTurn?: number;
  /**
   * 本回合此卡被 KO 時 +N 張獎賞卡（由 deferredPrizeBonusNextTurn promote 而來）。
   * 在對手（攻擊方）的 END_TURN 時清除。
   */
  deferredPrizeBonusThisTurn?: number;
  /**
   * v2.92：**單招下回合禁用**預約旗標（卡片層級）。
   * 卡面範例：「超級勇氣 — 在下個自己的回合，這隻寶可夢無法使用『超級勇氣』」。
   * 設於 ATTACK_POST（用該招時將招式名 push 到此陣列），於擁有者下個 END_TURN
   * 時 promote 為 blockedAttackNamesThisTurn（即下個自己回合開始前）。
   * 多招並存用陣列（未來可能有同一隻寶可夢累積多個禁用招式）。
   */
  blockedAttackNamesNextTurn?: string[];
  /**
   * v2.92：**單招本回合禁用**（由 blockedAttackNamesNextTurn promote 而來）。
   * ATTACK handler / getAvailableAttacks 檢查：若當前要用的招式名 includes 其中 →
   * 禁用。在擁有者 END_TURN 清除。
   */
  blockedAttackNamesThisTurn?: string[];
  /**
   * ⭐v6.544：**直到離開戰鬥場前**禁用的招式名（破空焰ex｜烈火爆進「這隻寶可夢離開戰鬥場前無法使用『烈火爆進』」）。
   *   不隨回合轉換清除；離開戰鬥場（CLEAR_ON_EXIT_FLAGS）／備戰兜底（BENCH_SCRUB_LOCK_FLAGS）時清除。
   *   判定只問 instance-flags.ts isAttackNameBlocked。
   */
  blockedAttackNamesUntilExit?: string[];
  /**
   * v2.101：**下個對手回合此卡弱點失效**預約旗標（卡片層級）。
   * 卡面範例：「鋁鋼橋龍ex｜金屬防禦強化 — 在下個對手的回合，這隻寶可夢的弱點全部消除。」
   * 由**攻擊方**在自己 ATTACK_POST 設於自己的 active，於擁有者下個 END_TURN 時
   * promote 為 weaknessDisabledThisTurn（即對手下個回合開始前）。
   * 在對手（攻擊方）下個 END_TURN 時清除（由 attacker 的 END_TURN 負責 ThisTurn 清理）。
   */
  weaknessDisabledNextTurn?: boolean;
  /**
   * v2.101：**本回合此卡弱點失效**（由 weaknessDisabledNextTurn promote）。
   * 於 engine 的 attack pipeline 的 weakness ×2 判定點加入此旗標檢查 —
   * 若 defender.active 有此旗標則跳過 weakness。
   */
  weaknessDisabledThisTurn?: boolean;
  /**
   * v2.101：**下個對手回合此卡不受【基礎】寶可夢招式傷害**預約旗標。
   * 卡面範例：「鋁鋼橋龍｜塗層攻擊 — 在下個對手的回合，這隻寶可夢不會受到【基礎】寶可夢招式的傷害。」
   * 由攻擊方在自己 ATTACK_POST 設於自己的 active，於擁有者下個 END_TURN 時 promote。
   * 注意：只擋「招式的傷害」，招式其他效果仍會觸發（此區別依卡面）。
   */
  immuneToBasicAttackNextTurn?: boolean;
  /** v5.885：下回合此卡不受「古代」寶可夢招式傷害(鐵毒蛾|瘋狂拒絕);promote→ThisTurn。 */
  immuneToAncientAttackNextTurn?: boolean;
  /** v5.885：本回合此卡不受「古代」寶可夢(attacker tags 含'古代')招式傷害。 */
  immuneToAncientAttackThisTurn?: boolean;
  /** v5.886：下回合此卡「不受 N 以下招式傷害」(石丸子/鐵甲蛹|變硬);promote→ThisTurn。 */
  blockAttackDamageIfLTENextTurn?: number;
  /** v5.886：本回合最終招式傷害 ≤ 此值則歸 0(不受N以下傷害);持續整個對手回合不消耗。 */
  blockAttackDamageIfLTEThisTurn?: number;
  /**
   * v2.101：**本回合此卡不受【基礎】寶可夢招式傷害**（由 immuneToBasicAttackNextTurn promote）。
   * 於 engine 的 attack pipeline：若 attacker card.stage === 'Basic' 且 defender 有此旗標 →
   * baseDamage 歸零（招式仍會打出、其他效果仍觸發）。
   */
  immuneToBasicAttackThisTurn?: boolean;
  /**
   * v5.338：太樂巴戈斯ex｜皇冠蛋白石專用旗標 — 上述基礎免傷「【無】寶可夢除外」。
   * 與 immuneToBasicAttackThisTurn 同時存在時，攻擊方 pokemonType==='Colorless'（【無】）不被擋，
   * 其他基礎寶可夢招式仍擋。其餘共用 immuneToBasicAttackThisTurn 的卡（塗層攻擊/閃光射線等）不設此旗標。
   */
  basicImmuneColorlessExcept?: boolean;
  /**
   * v2.174 阿塞蘿拉的惡作劇（Supporter / I）— 「在下個對手的回合，那隻寶可夢不會
   * 受到對手的『寶可夢【ex】』招式的傷害與效果的影響。」
   * 設於 ATTACK_POST 風格（reg 內把卡上立 NextTurn）；於擁有者下個 END_TURN 時 promote。
   * Engine attack pipeline：attacker 是 ex（subtype==='ex' || name.endsWith('ex')）
   * + defender 有 immuneToExAttackThisTurn → baseDamage=0 + 跳過 attack effects。
   * 在對手（攻擊方）下個 END_TURN 時清除 ThisTurn（同 weakness/immune 系列）。
   */
  immuneToExAttackNextTurn?: boolean;
  immuneToExAttackThisTurn?: boolean;
  /** v2.360 代歐奇希斯｜精神防護 — 下個對手回合不受擁有特性的寶可夢招式傷害 */
  immuneToAbilityPokemonNextTurn?: boolean;
  immuneToAbilityPokemonThisTurn?: boolean;
  /** v2.360 具甲武者｜要害斬 — 下個對手回合不受招式的傷害與效果影響 */
  immuneToAllAttackNextTurn?: boolean;
  immuneToAllAttackThisTurn?: boolean;
  /** v5.441 鐵壁/棉花之翼類「下個對手回合不受招式傷害」(效果照常)；NextTurn promote→ThisTurn */
  immuneToAttackDamageNextTurn?: boolean;
  immuneToAttackDamageThisTurn?: boolean;
  /**
   * v4.87 雷電獸｜閃光屏障（M5）— 下個對手回合，這隻寶可夢不會受到「進化寶可夢」的招式傷害。
   * Engine 攻擊 pipeline：attacker 為進化寶可夢（stage Stage1/Stage2 或 evolvesFrom 有值）
   * + defender 有 immuneToEvolutionAttackThisTurn → baseDamage = 0（招式效果照常）。
   * NextTurn 由 regPost 設於 self.active；END_TURN 於擁有者方 promote → ThisTurn；
   * 於攻擊方 END_TURN 清除 ThisTurn（同 immuneToBasicAttack 模式）。
   */
  immuneToEvolutionAttackNextTurn?: boolean;
  immuneToEvolutionAttackThisTurn?: boolean;
  /**
   * v5.455 青銅鐘｜金屬障礙（M5 J）— 下個對手回合，這隻受「進化寶可夢」招式傷害 -N（非全免）。
   * NextTurn 於擁有者 END_TURN promote 為 ThisTurn；ThisTurn 於對手 END_TURN 清除。
   */
  evolutionDamageReduceNextTurn?: number;
  evolutionDamageReduceThisTurn?: number;
  /**
   * v4.87 席多藍恩｜熔岩牆（M5）— 下個對手回合，這隻寶可夢不會受到處於【灼傷】狀態的
   * 寶可夢的招式傷害。
   * Engine 攻擊 pipeline：attacker.status === 'burned' （含 secondaryStatus）
   * + defender 有 immuneToBurnedAttackerThisTurn → baseDamage = 0。
   * NextTurn / ThisTurn 流轉同上。
   */
  immuneToBurnedAttackerNextTurn?: boolean;
  immuneToBurnedAttackerThisTurn?: boolean;
  /**
   * v2.187：化石上場旗標。標明此 instance 雖 cardId 對應 Item 卡（subtype=Item），
   * 但目前作為 HP60【無】屬性【基礎】寶可夢站在場上（戰鬥場或備戰）。
   *
   * - 設於 PLAY_FOSSIL action（手牌 → 備戰）
   * - getEffectiveHP / 弱抗 / 招式可附條件等 hook 都要 short-circuit
   * - EVOLVE / RETREAT 直接拒絕
   * - 永不持有 status / secondaryStatus（applyAction 末尾 sweep 清除）
   * - 自己回合 main phase 可走 DISCARD_FOSSIL 直接丟棄（非昏厥、對手不抽獎賞）
   * - 被打 KO 時走正常昏厥流程（給對手 1 張獎賞）
   */
  fossilOnField?: boolean;
  /**
   * v6.090「傳說」兩張合一競技場（傳說的海溝／山頂／熔岩洞）—— 這張實體卡是左半還是右半。
   *   0 = 左半、1 = 右半。
   * ⭐ Wilson 裁定（2026-08-01）：三張傳說場地卡「**分別視為左、右各為一張卡片**，
   *   但唯獨要同時一左一右才能使用、放到場上」。
   *   → 左右是**每張實體卡自己的身分**（建牌組時就定），不是渲染時數順序算出來的。
   * ⚠ 這是「持久性定義屬性」不是回合旗標 —— 同 fossilOnField，
   *   `toBareCard` 必須保留，否則洗回牌庫／棄牌區再回手就失去左右身分。
   * ⚠ 舊存檔／線上版本 skew 可能沒有這欄 → 讀取端一律 fail-open 回退成舊的「出現序 % 2」。
   */
  stadiumHalf?: 0 | 1;
  /** v2.362 振翼髮｜暗夜羽擊 — 特性被消除旗標（跨回合 promote 模型）
   * NextTurn 由攻擊 ATTACK_POST 設置；END_TURN 時 promotePending 將 NextTurn → ThisTurn。
   * ThisTurn 表示本回合無法使用此寶可夢的主動特性，同時被動封鎖。
   */
  abilityNullifiedNextTurn?: boolean;
  abilityNullifiedThisTurn?: boolean;
  /** v5.443 迷唇姐|強烈之吻 — instance 級延遲丟棄旗標(取代原 player.strongKissTargetIid)。
   *  下個對手回合結束時若此寶可夢仍在戰鬥場 → 連附加卡全部丟棄(非昏厥)。退備戰由 clearActiveEffects 清。 */
  strongKissDiscardPending?: boolean;
}

export type SpecialCondition =
  | 'poisoned' | 'burned' | 'asleep' | 'confused' | 'paralyzed';

// ── 玩家狀態 ────────────────────────────────────────────────────────────────

export interface PlayerState {
  name: string;
  /**
   * v5.055：對手回合動作 panel — 記錄此玩家「本回合做了哪些動作」buffer。
   * END_TURN 時搬到 turnActionsLog，currentTurnActions 清空。
   */
  currentTurnActions?: ActionRecord[];
  /**
   * v5.055：對手回合動作 panel — 歷史回合動作紀錄（保留最近 5 回合）。
   * UI 從這 array 讀取顯示「對手上 1/2/3/4/5 回合做了什麼」。
   * Rule 13 safe：array 元素是 TurnActionLog (object)，不是 array of array。
   */
  turnActionsLog?: TurnActionLog[];
  /** 手牌區（未出場） */
  hand: CardInstance[];
  /** 牌組（隨機排序，頂部 = index 0） */
  deck: CardInstance[];
  /** 出場寶可夢（null = 正在等待放置或全滅） */
  active: CardInstance | null;
  /** 備戰區（最多 5 隻） */
  bench: CardInstance[];
  /** 墓地 */
  discard: CardInstance[];
  /** 獎賞卡（6 張，正面朝下） */
  prizes: CardInstance[];
  /** 本回合是否已附加能量 */
  energyAttachedThisTurn: boolean;
  /** 本回合是否已打出支援者 */
  supporterPlayedThisTurn: boolean;
  /** v4.4995：本回合是否已打出「阿杏的秘招」支援者 — 叉字蝠 SV6a 怨影使者 gate 用 */
  akyoSecretPlayedThisTurn?: boolean;
  /** v2.57：本回合是否已打出「名稱含『火箭隊』的支援者」— 火箭隊的工廠 gate 用 */
  rocketSupporterPlayedThisTurn?: boolean;
  /** v2.160：本回合是否已打出「古代」標籤的支援者 — 雄偉牙｜地盤崩壞 條件用 */
  ancientSupporterPlayedThisTurn?: boolean;
  /** v2.306：本回合是否已打出「卡娜莉」支援者 — 光電傘蜥｜頸傘發電 條件用 */
  carnelliPlayedThisTurn?: boolean;
  /** v2.360：瑪琪艾兒 supporter played - 妙喵｜拍檔攻擊 用 */
  magearnaPlayedThisTurn?: boolean;
  /** v5.995 本回合是否從手牌使出「庫瑟洛斯奇的企圖」（烏賊王｜勾結觸手 條件；END_TURN 重置） */
  kuceroskPlayedThisTurn?: boolean;
  /** v2.360：塔拉剛 supporter played - 河馬獸｜龍捲風噴射 用 */
  talarongPlayedThisTurn?: boolean;
  /**
   * v2.174 鐵之防禦強化（Item / I）— 在下個對手的回合，自己的所有【鋼】寶可夢
   * 受到對手寶可夢招式的傷害 -30。打出時設於 self（設旗標方）的 NextTurn flag。
   * ★ v5.538：此為「對手回合」型旗標（由設旗標方在【對手回合】保護自己的鋼），與
   *   「自己下回合」型（noAttacks/cantPlayItem/Supporter/Evolve/Stadium，設於對手側、
   *   於對手自己回合生效）不同 → 必須在【設旗標方(ender=aIdx) END_TURN、對手回合開始時】
   *   promote 為 ThisTurn，並在【對手回合結束、設旗標方回合開始(nextIdx=設旗標方)時】清除。
   *   （原 v2.174 誤放在 nextP「自己下回合」promote 區塊 → 對手攻擊時 -30 從未生效；
   *   玩家報「全金屬實驗室+鐵之防禦+防護充能應-90卻只-60」，v5.538 修。engine.ts END_TURN。）
   * 攻擊計算時：defender 屬性為【鋼】 + defendingPlayer.metalShieldThisTurn → -30。
   */
  metalShieldNextTurn?: number; // v5.766：改計數(用幾張鐵之防禦強化),減傷=30×count
  /**
   * ⭐v6.530 密勒頓｜防護代碼（玩家層級「對手回合」型）：值＝使出招式的那隻密勒頓的 iid。
   *   卡面「在下個對手的回合，自己的所有『未來』寶可夢不會受到『寶可夢【ex】』招式的傷害。若這隻寶可夢離開戰鬥場，則這個效果消除。」
   *   官方 Q&A：下個對手回合才由配樂之笛放上備戰的鐵頭殼ex 也「不會受到傷害」⇒ 不能只標在當時在場的寶可夢上。
   *   promote／clear 時機同 metalShield；判定只問 defense.ts futureShieldProtects（那隻密勒頓仍在戰鬥場才生效）。
   */
  futureShieldNextTurn?: string;
  futureShieldThisTurn?: string;
  metalShieldThisTurn?: number;
  /**
   * v5.641 阿蜜的目光（Supporter）— 下個對手的回合，自己的「所有」寶可夢（含新上場）受到對手寶可夢
   *   招式的傷害 -N(30)。玩家層級數值旗標 → 天然涵蓋備戰/新上場/換上的(非 instance 限定)；對手回合型，
   *   promote/clear 時機同 metalShield。攻擊計算：defendingPlayer.flatDamageReduceThisTurn>0 → -N(無屬性限制)。
   */
  flatDamageReduceNextTurn?: number;
  flatDamageReduceThisTurn?: number;
  /**
   * v2.174 霍米加的演奏（Supporter / J）— 在下個對手的回合，對手的【中毒】寶可夢
   * 無法撤退（包含新中毒的）。
   * 設於對手側的 cantRetreatIfPoisonedNextTurn；於該對手 END_TURN 時 promote。
   * RETREAT handler 檢查 attacker.cantRetreatIfPoisonedThisTurn + active.status==='poisoned'
   * → 阻擋撤退。
   */
  // ⭐v6.532：'as-attack-effect' ＝ 由九尾｜靈怪變化等「作為招式的效果」使出（緊張感等「從手牌使出」的免疫不適用）
  cantRetreatIfPoisonedNextTurn?: boolean | 'as-attack-effect';
  cantRetreatIfPoisonedThisTurn?: boolean | 'as-attack-effect';
  /** 本回合是否已撤退 */
  retreatedThisTurn: boolean;
  /** v3.24 力之沙漏 per-turn flag — 避免 END_TURN 重複觸發 prompt
   *   bug 場景：END_TURN 設 pendingSelection 後 return state，turn 沒真正結束。
   *   resolver 完成後 user 再按結束回合 → END_TURN 又進 hook → 棄牌區還有
   *   基本能量就再 prompt → 無限循環。 */
  lourisToolUsedThisTurn?: boolean;
  /**
   * 招式效果設下的「下個自己回合，自己所有寶可夢（含新上場的）無法使用招式」預約旗標。
   * 例：電擊魔獸｜雷電在地。
   * 在擁有者下個回合開始前（END_TURN 時於 nextIdx 方）promote 為 noAttacksThisTurn。
   */
  noAttacksNextTurn?: boolean;
  /**
   * v2.113 空手道王的演練 — 本回合自己的寶可夢招式對對手戰鬥場的 ex +40 傷害。
   * 打出 Supporter 當下設 true，回合結束時清除。
   */
  karateKingBonusThisTurn?: boolean;
  /**
   * v4.87 格拉吉歐的決戰（Supporter / M5）— 這個回合，自己的寶可夢（「擁有規則的寶可夢」除外）
   * 對對手戰鬥寶可夢造成的招式傷害 +80。
   * gate：使用此卡時手牌只能有此 1 張。打出當下設 true（已通過 hand=1 gate）；END_TURN 清除。
   * Engine 攻擊 pipeline：若 gladionDuelBonusThisTurn === true 且 attackerCard 非規則寶可夢 → +80。
   */
  gladionDuelBonusThisTurn?: boolean;
  /**
   * v4.898 重試徽章（PokemonTool / M5）— 每回合 1 次的 coin re-flip 用過旗標。
   * Setter: RESOLVE_SELECTION 處理 m5-retry-badge-decide 時，若玩家選「重擲」→ true。
   * Reader: engine.ts ATTACK 末端的 retry-badge 條件檢查 — 若已 true 則不開 modal-choice。
   * END_TURN: 自己回合結束時清。注意「不重擲」不算用過（卡面「可」= 可選擇不啟用）。
   */
  retryBadgeUsedThisTurn?: boolean;
  /**
   * v4.892 迷唇姐｜強烈之吻（招式效果 / M5）— delayed discard 標記。
   * 卡面：「下個回合結束時，將承受此招式的寶可夢及其身上附加的所有卡，全部丟棄。」
   *
   * Setter：迷唇姐 用 強烈之吻 後，POST 設 defender player.strongKissTargetIid = defender.active.iid。
   * Reader：engine END_TURN at defender's turn end —
   *   若 currentPlayer.active && currentPlayer.active.iid === strongKissTargetIid → 丟棄整套。
   *   否則（已撤退/被 KO/變動）→ 不發動。
   *   無論觸發與否，清除 marker。
   *
   * **重要**：丟棄 ≠ 昏厥。不給對手獎賞卡，不觸發 PASSIVE_ON_KO / PASSIVE_KO_RETALIATION。
   * 單一 marker（同一玩家側同時只能掛一個強烈之吻效果；多次施加會覆蓋）。
   */
  strongKissTargetIid?: string;
  /**
   * v2.139 烏栗效果 2 — 本回合自己的寶可夢招式對對手戰鬥場的 ex/V +30 傷害。
   * 打出 Supporter 當下設 true，回合結束時清除。
   */
  unrudaBonusThisTurn?: boolean;
  /**
   * v2.228 納莉 — 「在使用了這張卡的回合結束時，若自己的手牌有 5 張以上，則將自己的手牌全部丟棄。」
   * 打出納莉當下設 true；END_TURN 時於 aIdx 方檢查 hand.length >= 5 → 全丟，然後清除旗標。
   */
  nanuDiscardAtTurnEnd?: boolean;
  /**
   * 本回合，此玩家所有寶可夢皆無法使用招式（由 noAttacksNextTurn promote）。
   * 在 END_TURN 時清除（於 aIdx 方）。
   */
  noAttacksThisTurn?: boolean;
  /**
   * Wave 39：玩家級「下個自己回合無法從手牌使出物品卡」預約旗標（例：含羞苞｜癢癢花粉）。
   * 於擁有者下個 END_TURN（= nextIdx 方）promote 為 cantPlayItemThisTurn。
   */
  cantPlayItemNextTurn?: boolean;
  /**
   * 本回合此玩家無法從手牌使出物品卡（由 cantPlayItemNextTurn promote）。
   * 在 END_TURN 時清除（於 aIdx 方）。
   */
  cantPlayItemThisTurn?: boolean;
  /**
   * Wave 39：玩家級「下個自己回合無法從手牌使出支援者卡」預約旗標（例：吼叫尾ex｜絕叫）。
   */
  cantPlaySupporterNextTurn?: boolean;
  cantPlaySupporterThisTurn?: boolean;
  /**
   * Wave 39：玩家級「下個自己回合無法從手牌使出寶可夢並完成進化」預約旗標（例：青銅鐘｜進化妨礙者）。
   */
  cantEvolveNextTurn?: boolean;
  /**
   * v4.33：燒灼大地（古玉魚）— 下回合對手禁出競技場。
   * 設定於對手用 燒灼大地 + 實際丟棄了競技場時；對手 END_TURN 才清除。
   */
  cantPlayStadiumThisTurn?: boolean;
  cantPlayStadiumNextTurn?: boolean;
  /**
   * ⭐v6.672 M7 超級阿勃梭魯Zex｜血紅恐懼：「在下個對手的回合，對手無法從手牌附上特殊能量卡，也無法使出競技場卡。」
   * 由攻擊方設在對手身上（NextTurn），對手的回合開始時 promote 成 ThisTurn、對手 END_TURN 清除
   * （與 cantPlayStadiumNextTurn 同一家族、同一個 promote／clear 位置）。玩家層級的封鎖 ⇒ 不受寶可夢的效果免疫影響。
   */
  cantAttachSpecialEnergyFromHandNextTurn?: boolean;
  cantAttachSpecialEnergyFromHandThisTurn?: boolean;
  /**
   * ⭐v6.672 M7 可爾妮的全力（支援者）：「在這個回合，自己的『超級進化寶可夢【ex】』使用的招式，
   * 對對手的戰鬥寶可夢造成的傷害，依對手已經獲得的獎賞卡每1張『+20』點。」本回合有效、END_TURN 清除。
   * 張數在出招當下才數（打出支援者之後對手又拿獎賞也照當下張數）。
   */
  korrinaFullPowerThisTurn?: boolean;
  /**
   * ⭐v6.356 蟾蜍王｜撼盪拳（M6a 19982）—— 玩家級「下個自己的回合，每次從手牌使出訓練家卡前
   * 擲 1 次硬幣」預約旗標。卡面逐字：「在下個對手的回合，每次對手從手牌使出訓練家卡時，
   * 使用前擲1次硬幣。若為反面，則不算使用過那張卡，將其丟棄。」
   * 由攻擊方的 ATTACK_POST 設在**對手（dIdx）**身上；於該玩家下個 END_TURN（＝ nextIdx 方）
   * promote 成 trainerCoinFlipThisTurn。與 cantPlayItemNextTurn／cantPlaySupporterNextTurn／
   * cantPlayStadiumNextTurn 同一家族、同一個 promote／clear 位置。
   * ⚠ 布林（不是計數）—— 卡面是「擲1次硬幣」，兩隻蟾蜍王連續兩回合使用也只擲 1 次。
   */
  trainerCoinFlipNextTurn?: boolean;
  /**
   * ⭐v6.356 本回合此玩家每次從手牌使出訓練家卡前要擲 1 次硬幣
   * （由 trainerCoinFlipNextTurn promote）。在 END_TURN 時清除（於 aIdx 方）。
   */
  trainerCoinFlipThisTurn?: boolean;
  cantEvolveThisTurn?: boolean;
  /**
   * Wave 42：玩家級「本回合自己的【鬥】寶可夢招式傷害 +N」累積值（例：力量蛋白飲）。
   * 每使用 1 張 +30。只對 pokemonType==='Fighting' 的攻擊者生效；在 weakness 前套用。
   * 在 END_TURN 時清除（於 aIdx 方）。
   */
  damageBoostFightingThisTurn?: number;
  /**
   * Wave 43：白蕾雅（Supporter）— 本回合，若對手戰鬥寶可夢因自己的「太晶」寶可夢使用的招式而 KO，
   * 則多取 1 張獎賞卡。打出 supporter 時設為 true，KO 路徑於攻擊方獲獎前檢查此旗標 +
   * 攻擊方 active 是否為太晶（card.tags?.includes('太晶')）。
   * 在 END_TURN 時清除（於 aIdx 方）。
   * v2.48：攻擊者太晶偵測從 attacks kludge 改為 tags（scraper 已遷移資料）。
   */
  teraKoBonusPrizeThisTurn?: boolean;
  /**
   * v2.185：巴貝娜與荷蓮娜（Supporter / I）— 本回合，若對手戰鬥寶可夢因自己的「N 的」寶可夢
   * 招式 KO，則多取 3 張獎賞卡。打出時設 true，KO 路徑於攻擊方獲獎前檢查此旗標 +
   * 攻擊方 active.name 以「N的」開頭。在 END_TURN 時清除（於 aIdx 方）。
   * Gate：場上 6 種特定 N 寶可夢（N的達摩狒狒 / N的索羅亞克ex / N的雙倍多多冰 /
   *       N的齒輪怪 / N的萊希拉姆 / N的捷克羅姆）必須**全部**在場（active+bench）。
   */
  bagonElenaThisTurn?: boolean;
  /**
   * v2.91：本回合玩家已經使用過的**主動特性名稱**清單（同名特性一回合限 1 次）。
   * 用於：使者衝刺（超級袋獸ex）/ 月光循環（月石）等卡面明寫「在使用了其他
   * 的『XX』的回合，此特性無法使用」的規則。
   * 與 CardInstance.abilityUsedThisTurn 不同：後者是「此卡實例一回合 1 次」
   * （多隻同名可各用一次），本欄位是「本回合所有同名共享 1 次」。
   * USE_ABILITY handler 於使用前檢查 includes，使用後 push name；END_TURN 清除。
   */
  abilityNamesUsedThisTurn?: string[];
  /**
   * v6.225 手牌特性（USE_HAND_ABILITY）「每回合限 1 次」的 per-instance 追蹤（以 iid 為鍵）。
   * 卡面「在自己的回合，若手牌有這張卡…則可使用1次」主詞是「這張卡」——兩張同名
   * 各可用一次（烈箭鷹ex｜激動俯衝、齒輪怪｜緊急迴轉）。原誤用 abilityNamesUsedThisTurn
   * （特性名共享）導致第 2 張被誤擋。SHARED_ONCE_PER_TURN_ABILITY_NAMES 內的特性
   * 仍走特性名共享（卡面明寫的跨實例限制）。END_TURN 與 abilityNamesUsedThisTurn 一同清除。
   * ⚠ Firestore：純 string[]（非巢狀陣列），可安全序列化。
   */
  handAbilityUsedIidsThisTurn?: string[];
}

// ── 擁有規則的寶可夢（Pokémon with a Rule Box）判定 ─────────────────────────
/**
 * PTCG 規則盒寶可夢 = ex / V / VMAX / VSTAR / GX / EX / Tag Team GX 等
 * （有規則欄位的寶可夢卡）。用於：呆呆王｜耀閃挑戰 判定「擁有規則的寶可夢
 * 除外」不能取它招式來複製。
 *
 * Scraper 目前寫入的 subtype 值：'ex' / 'VSTAR' / 'MegaEvolution' 等。
 * 常見可能出現的都列在這：若官方推出新規則盒寶可夢要加。
 */
export const RULE_BOX_SUBTYPES = new Set<string>([
  'ex', 'EX', 'V', 'VMAX', 'VSTAR', 'GX', 'MegaEvolution',
]);

// ── 待選擇狀態（訓練家/招式效果需要玩家做決定時）──────────────────────────

export interface PendingSelection {
  // ⚠⚠ 這裡**沒有** validIids 欄位，而且不要加回來。
  //   「這個 picker 能勾什麼」的白名單一律寫在 `params.validIids` ——
  //   engine 的中央消毒閘（sanitizeSelectedIids）與 UI／AI 的候選產生器都只讀 params。
  //   v6.394 曾因為 _shared 的 healOneOwnPokemonPending 寫在頂層而把欄位補進來，
  //   v6.396 把那一處改接 params 之後，頂層欄位就是死欄位了 ⇒ 移除。
  /** 選擇類型 */
  type: 'deck-search' | 'bench-choose' | 'hand-discard' | 'heal-target'
      | 'opp-bench-choose'  // 選對手備戰寶可夢（老大的指令、頂尖捕捉器）
      | 'opp-poke-choose'   // 選對手任意寶可夢（含出場，例如狙擊羽毛）
      | 'discard-search'    // 從棄牌區選擇（夜間擔架、能量回收器、奇跡修正檔）
      | 'hand-choose'       // 從手牌選擇但不丟棄（神奇糖果第一步）
      | 'damage-distribute' // 傷害指示物自由分配到多隻對手備戰（幻影奇襲、類似機制）
      | 'energy-distribute' // v2.87 同類能量自由分配（+/- 計數器 UI；龐克練肌 / 過度放電 / 合金建造）
      | 'active-energy-discard' // v2.63 撤退時手動選擇要丟哪幾張附加能量（多屬性時詢問）
      | 'modal-choice'      // v2.139 二選一/多選一文字選單（烏栗 swap vs +30 / 火箭隊的工廠 三選一 等）
      | 'reorder-deck-top'; // v2.164 排序牌庫頂 N 張（推理組合 / 蕾荷）— 可選擇允許丟棄
                            //   params.candidateIids: string[] — 要排序的 iid 列表（必填）
                            //   params.allowDiscard?: boolean — 允許在排序時把部分 iid 丟棄（蕾荷）
                            //   params.titleOverride?: string — UI 標題客製
                            //   selectedIids 解讀為「保留並排序的 iid 列表」（index 0 = top of deck）
                            //   未列出的 iid：若 allowDiscard 視為丟棄；否則 resolver 應抑制接受（minCount=候選數）
  /** 需要做選擇的玩家 */
  actorIdx: 0 | 1;
  /** 來源牌堆/目標的玩家（通常等於 actorIdx） */
  sourcePlayerIdx: 0 | 1;
  /** 篩選條件（'Basic', 'Pokemon', 'Energy', 'TOP6', 'Basic:HP70' 等） */
  filter?: string;
  /** 最少選取數 */
  minCount: number;
  /** 最多選取數 */
  maxCount: number;
  /** 效果繼續 key（在 RESOLVERS 登錄表中查找） */
  effectKey: string;
  /** 額外傳遞給 resolver 的參數 */
  params?: Record<string, unknown>;
  /**
   * ⭐⭐⭐ v6.175 這個 picker 的識別碼（engine 在「新的 pending 誕生時」單點蓋章，單調遞增）。
   *
   * ⚠ 為什麼需要它：`RESOLVE_SELECTION` 原本**完全沒有**「這個選擇是回答哪一個 picker」的資訊，
   *   engine 收到就套到「當下那一個」pending。多段 picker（先選能量 → 再選目標）兩段的 payload
   *   都是 `string[] of iid`，形狀一模一樣 ⇒ 只要有一發選擇遲到／被重按／排隊後才送達，
   *   第 1 段的答案就會被當成第 2 段的答案吃下去。
   *   （實證：錦標賽「薪水小偷 R2」火焰雞ex｜沸騰鬥志 —— 玩家把能量 iid 送成了「附加目標」，
   *     engine 找不到那隻寶可夢，舊實作把能量從棄牌區扣掉卻沒附上去，整張卡消失。）
   * client 於 RESOLVE_SELECTION 帶回 `pendingToken`；對不上一律不執行且 pending 留在原地。
   * ⚠ 舊 client 不會帶 ⇒ fail-open（維持既有行為），由 sanitize 閘兜底。
   */
  token?: number;
}

// ── 遊戲狀態 ────────────────────────────────────────────────────────────────

/**
 * ⭐v6.357 站長裁定 C-7：field-wide 受傷反擊（怨恨旋渦／群聚反擊）的「宣告當時」快照條目。
 * 卡面前提是「只要這隻寶可夢**在場上**」；PTCG 招式效果同時 resolve ⇒ 即使持有者被同一招式
 * 打到昏厥離場，只要**宣告當時**它在場上且特性生效，反擊仍然要放（比照 _attackTimeCalmGround）。
 * ⚠ ability 記的是「宣告當時 isAbilityHolderEffective 判定為 true」的那一個特性名 ——
 *   存的是**判定結果**不是卡名；宣告當時被消除的持有者根本不會進這份快照。
 */
export interface FieldWideRetalHolderSnapshot {
  /** 持有者 CardInstance 的 iid（與當下盤面聯集時的去重鍵）。 */
  iid: string;
  /** 宣告當時**生效中**的 field-wide 反擊特性名。 */
  ability: string;
}

export interface GameState {
  /** 線上開局交易固定的雙方復盤公開選擇，只供本機復盤使用。 */
  replayShared?: boolean;
  /** 本局唯一 ID */
  id: string;
  /**
   * ⭐v6.175 pending 識別碼發號機（單調遞增）。engine 在 applyAction 單一出口蓋章，
   * 只有「還沒有 token 的新 pending」才會拿號 ⇒ 同一個 picker 全程 token 不變。
   */
  _pendingSeq?: number;
  /**
   * ⭐⭐⭐ v6.181 「拒絕出口」旗標（transient，絕不落地）。
   * 效果層用 `rejectAbilityUse()` 表態「這個動作條件不符、不該執行」時設此欄；
   * `applyAction` 的單一出口看到它就**原樣回傳動作前的 state**（只補一行原因 log），
   * 保證「拒絕 = 完全 no-op」——不消耗『本回合已使用特性』、不留旗標／代價／半開的 pending。
   * ⚠ 只在同一次 applyAction 內存活，出口一定會清掉，不會寫進 Firestore。
   */
  _abilityUseRejected?: string;
  /** ⭐ v6.181 拒絕原因 log 要記在哪個玩家名下（配合 `_abilityUseRejected`）。 */
  _abilityUseRejectedIdx?: 0 | 1 | null;
  /**
   * ⭐v6.175 連續被拒的 RESOLVE_SELECTION 次數（同一個 pending 內累計，成功解析即歸零）。
   * ⚠ 上限存在的理由：本機 AI／舊 client 有可能送出「完全不合法」的選擇，
   *   若無條件保留 pending 會變成永遠解不掉的死結（自我重呼叫必須有上限）。
   *   超過上限就退回舊行為（照常以空選擇解析），保證不會軟鎖。
   */
  _rejectedResolveStreak?: number;
  /** ⭐v6.175 上面那個計數綁定的 pending token（換 picker 就重新計數）。 */
  _rejectedResolveTok?: number;
  /**
   * v5.457 本局建立時間戳（createGame 設 Date.now()）。
   * 線上同步「跨局防舊」用：再來一局後，舊局殘留 snapshot 雖 log 較長，但 createdAt 較早 →
   * 推/收兩端據此拒收，避免舊局蓋掉新局（玩家回到上一盤最後一手）。舊版無此欄位視為 0(最舊)。
   */
  createdAt?: number;
  /**
   * ⭐⭐⭐v6.214③ 建局時刻的**伺服器時鐘**估計值（epoch ms）。
   *
   * `createdAt` 用的是建局那一端瀏覽器的 `Date.now()`，而 v6.198 實證線上玩家的時鐘偏差
   * 有 -11 秒 / -77 秒 / -4.9 小時 ⇒ 兩局由不同玩家建立時，跨局防舊的大小比較可能反向。
   * 本欄位由 `server-clock.ts` 依伺服器回應的時戳推得（誤差上界 = RTT/2，實務上幾百毫秒）。
   *
   * ⚠⚠ **可能缺席**，而且缺席有兩種完全不同的意思，都必須當成「不知道」：
   *   (a) 舊版 client 建的局（v6.213 以前完全沒有這個欄位）；
   *   (b) 這一端從沒同步到伺服器時戳（本機對戰／vs AI／單元測試／伺服器端 bundle）。
   * ⇒ 跨局比較一律走 `sync-guards.isOlderGame()`：**兩局都有**這個欄位才用它，
   *   只要任一邊缺席就逐字退回原本的 `createdAt` 比較（既有進行中的對局零影響）。
   */
  createdAtSrv?: number;
  /**
   * v4.898 重試徽章（M5）— 本次 ATTACK action 中是否呼叫過 flipCoinsWithLog。
   * Setter: flipCoinsWithLog 自動設 true；Resetter: ATTACK 開頭設 false。
   * 用於 ATTACK 末端決定是否開 retry-badge modal-choice picker。
   * Outside-of-ATTACK 擲幣（sleep/burn checkup）也會 set，但 ATTACK 沒讀 → 無影響。
   */
  coinFlippedThisAttack?: boolean;
  /** v5.517 收斂：本次攻擊是否已於引擎主管線套過「攻擊方加成」(力量蛋白飲/烏栗/passive 等)。
   *  防止中央 helper dealAttackDamageToTarget 對戰鬥位重複套。ATTACK 起點 reset。 */
  _attackerActiveBonusDone?: boolean;
  // >>> v6413-attack-self-penalty
  /**
   * ⭐⭐⭐v6.413：本次攻擊讀到的「招致削傷」（nextOwnAttackPenalty）數值快照。
   *
   * 卡面逐字：「在下個對手的回合，受到這個招式的寶可夢**使用招式的傷害**「-N」點。」
   * ⇒ 說的是「這一次招式的傷害」，不是「對某一隻的傷害」。
   * 站長裁定（2026-09-20）：一招打多隻時**每一隻都扣 -N**，而旗標**只消耗一次**。
   * ⇒ 第一次讀到旗標時把值寫進這裡，後續目標改讀這一個。
   * ⚠ engine 在每一次 ATTACK 開頭重置（與 `_attackerActiveBonusDone` 同一處）。
   */
  _attackSelfPenalty?: number;
  // >>> v6414-attack-time-attack-name
  /**
   * ⭐⭐⭐v6.414：**本次攻擊宣告的招式名**（攻擊宣告當時的快照，與其他 `_attackTime*` 同一個
   * 設定點）。招式限定的加傷／覆寫要靠它比對，而且**延後結算／狙擊路徑**也讀得到同一份
   * （IRON_RULES Rule 38：判準只能有一份，不可以讓 engine 與 effects 各自再取一次招式名）。
   */
  _attackTimeAttackName?: string;
  /** v6.689：有連續出招特性的寶可夢，宣告時是否為符合來源條件的第一擊。 */
  _attackTimeRepeatFirst?: boolean;
  // <<< v6414-attack-time-attack-name
  // >>> v6416-client-version-stamp
  /**
   * ⭐⭐⭐v6.416：**算這一手的那台 client 的引擎版本**（每一座各一個純量欄位）。
   *
   * 【為什麼需要】休閒線上對戰**不是伺服器權威**：誰做動作、誰的瀏覽器就跑 `applyAction`，
   * 再由 `pushGameState` 把整份盤面推給對手。⇒ 一局裡每一手可能由**不同版本**算出來，
   * 而對戰記錄上完全看不出來。
   * 2026-09-20 的「耿鬼ex｜死亡宣告沒觸發」回報就是這樣：引擎其實沒有 bug，
   * 是攻擊方那台停在 v6.355 之前的舊 bundle —— 但要靠逐版重現才能定案。
   * 有了這兩個欄位，對戰記錄第一眼就看得出雙方跑的是哪一版。
   *
   * ⚠⚠ **刻意用兩個純量而不是 `[string, string]` 陣列**：Firestore 禁巢狀陣列
   * （v6.056／v6.359／v6.361 同一條規則）。
   */
  _clientVerP0?: string;
  /** 見 `_clientVerP0`。 */
  _clientVerP1?: string;
  // <<< v6416-client-version-stamp
  // <<< v6413-attack-self-penalty
  /**
   * ⭐⭐⭐ v6.407：本次招式「已經決定、但還沒有執行」的**自身能量付出**。
   *
   * 為什麼要這個欄位（官方裁定）：招式結算是**三段**——
   *   ① 傷害計算與造成 → ② 招式效果（含丟自己的能量）→ ③ 受傷時的特性／道具。
   *   依據：`PTCG RULES/PTCG_RULES.md` §17.46.D（粉碎箭 vs 凍原堡壘：
   *   「在因招式的效果丟棄能量之前，就會先計算招式的傷害」）、
   *   以及伏特【雷】能量的官方 Q&A（閃電鳥｜十萬伏特丟光能量仍然 +60：
   *   「會在造成招式傷害後，才丟棄…能量卡」）。
   *
   * ⚠ 這是 **transient**：只活在同一次 ATTACK 的 applyAction 裡，engine flush 完就刪掉，
   *   不會跟著房間同步出去。
   * ⚠ `items` 是**物件陣列**（物件內才是字串陣列）—— Firestore 禁的是「陣列直接包陣列」，
   *   這個形狀合法；但反正它不會被寫出去。
   */
  _attackEnergyPayment?: {
    /** 付出的是哪一側（攻擊方）。 */
    aIdx: 0 | 1;
    items: Array<{
      /** 要付出的能量 iid（在攻擊方戰鬥場寶可夢身上）。 */
      iids: string[];
      /** 付出方式：丟棄／放回手牌／放回牌庫（放回牌庫要重洗）。 */
      verb: 'discard' | 'return-to-hand' | 'return-to-deck';
      /** log 用的招式名。 */
      label: string;
    }>;
  };
  /**
   * v5.165 重試徽章 — 動態次數擲幣招式（機關槍合擊等）每次擲完把結果陣列
   * 暫存於此（如 ['正面','正面','反面']），供 ATTACK 末端 retry-badge modal
   * 顯示擲幣明細給玩家。Setter: 對應 regPre；Resetter: ATTACK 開頭 clear。
   */
  _machineGunLastFlips?: string[];
  /** v5.416：擲幣招式 regPre 記正面數供同招 regPost 判定（鱗粉颶風 ≥2 麻痺）。同一 ATTACK 內 set→read。 */
  _lastCoinHeads?: number;
  /**
   * ⭐v6.672 M7「若希望，選擇1個…能量，將其丟棄。這個情況下，〔追加效果〕」：regPre 記下「這一次真的付了」的招式 key，
   * 同招 regPost 讀它決定追加效果、讀完即清（transient；同一次 ATTACK 內 set→read）。
   * 站長裁定（2026-11-26）：「這個情況下」＝要真的完成前段才有追加效果；身上沒有符合的能量就不能追加。
   */
  _attackOptInPaid?: string;
  /**
   * v5.262 重試徽章 — 玩家選「保留剛才擲幣結果」時, engine 把要 inject 的擲幣結果
   * 放到此 queue, flipCoinsWithLog 每次擲幣前從 queue.shift() 取一個 inject,
   * queue 空就 random. ATTACK 結束時 clear. 解決 inline caller 沒 forward action 進 helper 的問題.
   */
  _retryInjectedFlipsQueue?: string[];
  phase: GamePhase;
  /** 正式對戰階段的回合小分段 */
  turnPhase: TurnPhase;
  /** 目前行動玩家（0 = P1, 1 = P2） */
  activePlayerIndex: 0 | 1;
  /** v3.85: 本回合是否打過「稜鏡塔」(per-player)，給昂主花葉蒂放置 gate 用。每回合結束時 reset。 */
  prismTowerPlayedThisTurn?: [boolean, boolean];
  /**
   * v4.24 對戰計時器（賽事用）— 由 engine.ts 在 setup→playing transition 設、END_TURN 累計。
   *   gameStartTime: 對戰起算時間戳（Date.now()，第 1 回合 DRAW 階段開始時設）
   *   currentTurnStartTime: 當前回合起算時間戳（每次 END_TURN 切換到下一玩家時重置）
   *   playerTurnTimeMs: 每位玩家累計回合時間（毫秒）[P1, P2]
   * 全為 primitive 或 tuple-of-primitive，Firestore-safe（per Iron Rule 13）。
   */
  gameStartTime?: number;
  currentTurnStartTime?: number;
  playerTurnTimeMs?: [number, number];
  /** ⭐v6.745 積分賽個人總時數計時（只有積分賽、且配對時有開才有；見 lib/ranked/ranked-clock.ts）。引擎不讀它。 */
  rankedClock?: import('../tournament/player-clock').PlayerClockState & { auto?: number; idle?: { run: [number, number]; key: [string, string] } };   // auto：自動收尾的次數（auto-step.ts）；idle：各座位連續幾個自己的回合都由電腦收尾（ranked-clock.ts）
  /** 由 createGame 擲硬幣決定的先手方 */
  firstPlayerIdx: 0 | 1;
  players: [PlayerState, PlayerState];
  /** 回合數（從 1 開始，先手第一回合 = 1） */
  turn: number;
  /**
   * 第一回合旗標：先手第一回合不能攻擊也不能進化（Setup 寶可夢限制）
   */
  isFirstTurn: boolean;
  /** 等待 P1 or P2 在 setup 選完備戰區後，另一方是否也已完成 */
  setupDone: [boolean, boolean];
  /**
   * Mulligan 次數：起手 7 張沒有基礎寶可夢時的重抽次數。
   * 對手每次 mulligan 可多抽 1 張作為補償。
   */
  mulliganCounts: [number, number];
  /**
   * 待決定的 mulligan 補抽張數 [P1, P2]：
   * 對手（非我方）mulligan 時我方可補抽 N 張，玩家可選擇抽或不抽。
   * 值 > 0 時 setup 階段顯示選擇 UI；decide 後歸零（不論接不接受）。
   * 無 mulligan 則一開始就是 [0, 0]。
   */
  pendingMulliganDraw: [number, number];
  /**
   * v3.74：每方每次 mulligan 揭示的 7 張手牌 cardIds（給對手確認用，符合 PTCG 規則）。
   * v3.741：改 object 結構 + 每手 cardIds 用 '|' join 成一個字串 — 避開 Firestore
   *   array-of-array 不允許（同 v2.84 supporterTagsUsedThisTurn 修法）。
   * - mulliganRevealedHands.p1[i] = P1 第 i 次重抽失敗前的 7 張 cardIds，用 '|' join
   * - mulliganRevealedHands.p2[i] = P2 同上
   * createGame 時一次性決定；UI setup 期間顯示翻頁式 modal 給對手確認。
   * 沒 mulligan 的方對應陣列為空 []。
   */
  mulliganRevealedHands?: { p1: string[]; p2: string[] };
  /**
   * v3.74：每方是否已確認對方的 mulligan 揭示（看完 modal 按確認）。
   * 對方沒 mulligan 則自動為 true（無需確認）；雙方都 true 才能進 playing phase。
   */
  mulliganRevealConfirmed: [boolean, boolean];
  /**
   * v5.138：mulligan 補抽後重開 BENCH placement flag。
   * 流程：不需重抽方按準備完成 → 對手 mulligan reveal 確認 → 補抽 N>0 →
   *   設此 flag=true → UI 顯示「補抽後可加備戰」+「完成」按鈕 →
   *   按完成 → flag=false → tryAdvanceToPlaying。
   * Wilson 提供 PTCG 規則：非重抽方補抽後手牌可能有新基礎寶可夢，可選擇加備戰。
   * 補抽 0 張（雙方都 mulligan 或對手沒 mulligan）跳過此流程（不設 true）。
   * 只允許 BENCH_POKEMON（不能換 active、不能再 FINISH_SETUP）。
   */
  mulliganPostBenchOpen?: [boolean, boolean];

  // ── v6.051 互動式開局（閃焰王牌｜瞬間爆發力）────────────────────────────
  /**
   * 這一局的開局流程走哪一套。**只有雙方牌組任一含「瞬間爆發力」特性時才會是 'interactive'**；
   * 其餘對局（全站絕大多數）連碰都不碰新流程，走與 v6.050 以前完全相同的同步發牌。
   *
   * ⚠必須存在 state 裡而不是各 client 自己重算：線上收端、錦標賽（client 只收盤面）、
   *   回放都要能知道這局是哪一套；兩端卡池版本若有差異，各自重算會判定漂移 → desync。
   */
  openingFlow?: 'interactive';
  /**
   * 該座位正停在「手牌沒有【基礎】寶可夢、但有閃焰王牌」的決定點。
   * 官方 §17.40.G：「可以不將閃焰王牌放置於戰鬥場上嗎？→ 可以。可選擇是否放置。」
   */
  openingChoicePending?: [boolean, boolean];
  /** 該座位的起手手牌已定案（有基礎寶可夢、或已選擇用閃焰王牌開局）。 */
  openingDone?: [boolean, boolean];
  /**
   * v6.053 批3：開局結果已結算（`finalizeOpening` 跑過）＝ 重抽次數已換算成
   * `pendingMulliganDraw` / `mulliganRevealConfirmed`。
   *
   * ⚠這個旗標是**線上合併的關鍵**：休閒線上是雙端各自 applyAction 後推整份盤面，
   *   結算只會發生在其中一端。沒有旗標的話，收端無從分辨
   *   「pendingMulliganDraw=[0,0] 是還沒結算」還是「結算完、玩家也已經領完補抽」
   *   → 前者要採對方的結算結果，後者若重跑結算會**把補抽重新發一次**（作弊面）。
   */
  openingFinalized?: boolean;
  /** 行動紀錄（給 UI 顯示用） */
  log: LogEntry[];
  /** 勝者（game-over 時填入） */
  winner?: 0 | 1;
  winReason?: string;
  // >>> v6361-draw
  /**
   * ⭐⭐⭐ v6.361 站長裁定 D-11：雙方同時符合敗北條件 ⇒ **平手**。
   * 平手時 `winner` 這個 key **不存在**（不是 null、也不是 undefined 值）——
   * 與全站既有慣例一致：server_admin_patch.js 的 casualSideResult()（winner 為
   * null/undefined ⇒ 'draw'）、onMatchGameOver()（wSeat==null ⇒ 不結算、等管理員裁定）、
   * 統計聚合 winner:{$in:[0,1]}（排除平局），前端也已有「本場平手，等待管理員裁定」分支。
   * ⚠ 純量布林，**不是** per-player 陣列 —— Firestore 不支援巢狀陣列（v6.056／v6.359 事故）。
   */
  isDraw?: boolean;
  /** ⭐v6.767 積分賽開局雙方都沒準備好，伺服器取消這一場（沒有勝方、不計分，也不是平手）。 */
  setupVoid?: boolean;
  /**
   * ⭐⭐⭐ v6.361 站長裁定 D-10：「先結算 on-KO 特性再判勝負」用的**單一 action 內暫存**旗標。
   * 由 effects.liftEndgameForOnKoV6361（drain 內）或 engine.applyActionImpl 的延後區塊寫入，
   * 一定會在同一個 applyActionImpl 的中央重判點被**刪掉** ⇒ 絕不會寫進 Firestore／Mongo。
   * _v6361Lifted* 是「已經判出但被暫時收回」的勝方／原因，當重判不成立時的 fail-safe 還原值。
   * ⚠ 三個都是純量（boolean / 0|1 / string）—— 禁止 per-player 陣列（v6.056／v6.359 Firestore 事故）。
   */
  _v6361NeedsVerdict?: boolean;
  _v6361LiftedWinner?: 0 | 1;
  _v6361LiftedReason?: string;
  // <<< v6361-draw
  /**
   * v2.98：每側待領獎賞 [P1 owed, P2 owed]。
   * idx 為「應該取走的 owner」。由 addPendingPrize() 統一寫入。
   * M2 只用到 1（一般擊倒），ex 系列為 2（M4 處理）
   */
  pendingPrizes: [number, number];
  /**
   * 待處理的互動選擇（訓練家效果觸發時設定）
   * 設定後 UI 必須顯示選擇介面，玩家透過 RESOLVE_SELECTION 繼續
   */
  pendingSelection?: PendingSelection;
  /**
   * v4.933：pending 鏈式佇列。當 withPending 偵測到既有 pendingSelection 時，
   *   新的 PendingSelection 會 push 至此 queue；RESOLVE_SELECTION resolver 結束後
   *   若 pendingSelection 為空會自動從 queue pop 出下一筆設為新的 pendingSelection。
   * 修「多龍巴魯托ex 幻影奇襲 vs 手持循環扇」bug — 同一 ATTACK 內：
   *   1) TOOL_ON_DAMAGED(手持循環扇) 開 cycle-fan-step1 pending
   *   2) ATTACK_POST(幻影奇襲) regPost 又 withPending(dragapult-snipe) → 覆蓋掉 (1)
   *   → 玩家解完 dragapult-snipe 後 cycle-fan 永遠不出現。
   * 加 queue 後兩者依序解（先 cycle-fan，後 dragapult-snipe）。
   * Firestore-safe：PendingSelection[] 是 array of object，與既有 pendingSelection 內
   *   params/CardInstance 嵌套深度同級（per Iron Rule 13 — 禁的是 array of array）。
   */
  /** v5.678：招式以 picker 收尾時，跨 RESOLVE_SELECTION 保留回力鏢/燃料火 revive 快照。 */
  _pendingAttackEnergyRevive?: { aIdx: 0 | 1; boomIids: string[]; boomActiveIid: string; fuelIids: string[] };
  /**
   * ⭐⭐⭐v6.490「招式效果全部結束後才判定昏厥」：致死傷害已寫在 victimIid 身上、它以 HP≤0 暫留場上，
   *   等招式效果（ATTACK_POST 與它開出的選擇視窗鏈）全部結束，由 engine.drainPendingAttackKo 結算昏厥。
   *   存在期間 isZombieKO 對 victimIid 回 false（sanityKOSweep 等收斂點不會先用簡化版把它掃掉）。
   *   純資料（Firestore 可序列化、無巢狀陣列）。peakTypeInst＝造成傷害前的被攻擊實體（傳說的山頂判【無】沿用）。
   */
  _pendingAttackKo?: {
    aIdx: 0 | 1; dIdx: 0 | 1; victimIid: string; attackerIid?: string; attackerCardId: string;
    baseDamage: number; peakTypeInst: CardInstance | null; effectKey: string;
    /** 借招鏈（欺詐／揮指…）：使用者自己的 key ＋ 借來的各層 key；昏厥後逐一查 ATTACK_AFTER_KO（純字串陣列，非巢狀）。 */
    afterKoKeys?: string[];
    /** ⭐v6.520：招式的傷害當下**沒有**打倒（是之後的招式效果，例如退化光線把牠退化，才讓傷害超過 HP）。
     *  官方 Q&A（深淵之瞳）：這不算「受到招式的傷害而昏厥」⇒ 傳說的山頂、古舊能量等獎賞修正不生效，只拿基本張數。 */
    survivedDamage?: boolean;
    /** ⭐v6.534（審查 P1-1）：有一輪中央重判因為還在等選擇視窗而暫停（v6534-hold-verdict-pending-ko）⇒ drain 結算完要再請一次重判（含獎賞規則）。 */
    heldVerdict?: boolean;
  };
  /**
   * ⭐⭐ v6.362 站長裁定 A-1：賽富豪｜歡慶
   * 「若自己的手牌為30張，則獲得2張自己的獎賞卡。**然後**，將自己的手牌全部放回牌庫並重洗。」
   * 取獎時場上若有**正面朝上**的獎賞卡（克雷色利亞｜弦月光芒 翻的／火箭隊的妨礙機器人 換的），
   * 「addPendingPrize」 會開 「take-prize-choose」 逐張 picker ⇒「洗手牌」必須等整條 picker 鏈
   * 解完才做（站長逐字：「如果當時有翻正面的獎賞卡，就讓玩家選」）。
   * 形狀**逐字比照上面 v5.678 的 「_pendingAttackEnergyRevive」**：存待辦 → RESOLVE_SELECTION
   * 在 「!pendingSelection」 時補跑 → 立刻清旗標。全站只有一個出口
   * （engine.ts 的 「v6362-return-hand-after-prize」），END_TURN finalize 另有一道安全清除。
   * ⚠ 這是**單一純量物件**（「{ aIdx, label }」），不是 per-player 陣列，也沒有巢狀陣列
   *   ⇒ Firestore 禁令（v6.056／v6.359）在這裡自然滿足。
   */
  _pendingReturnHandToDeck?: { aIdx: 0 | 1; label: string };
  pendingChainQueue?: PendingSelection[];
  // >>> v6686-hand-evolution-pending
  /** 先處理進化特性時，待其所有選擇完成再處理已觸發的黑暗脈衝。 */
  _afterHandEvolutionPulse?: { owner: 0 | 1; iid: string; cardId: string };
  // <<< v6686-hand-evolution-pending
  /**
   * v2.160：上一次招式套用後實際造成的傷害量（含弱抗 / 道具減傷後最終值）。
   * 由 engine ATTACK handler 在傷害套用點寫入；ATTACK_POST 可讀取。
   * 招式效果如「朽木妖｜終極吸取（heal=實際傷害量）」依賴此值。
   * 每次 ATTACK 開始時重置，避免跨 attack 殘留。
   */
  lastDealtDamage?: number;
  /**
   * ⭐⭐⭐v6.238 這一次招式**總共**對「對手的戰鬥寶可夢」造成的傷害量。
   *
   * 為什麼不能沿用 `lastDealtDamage`：那一欄只在 engine 的 ATTACK 主管線寫入，
   * 而站內有一整族招式走的是「regPre 傷害設 0 →（效果／選擇視窗）→ 最後才用中央
   * `dealAttackDamageToTarget` 造傷害」的延後範本（超級路卡利歐ex｜波動突刺、
   * 克雷色利亞｜弦月光芒、甲賀忍蛙ex｜忍之利刃…）。那條路徑一個字都沒寫進
   * `lastDealtDamage` ⇒ 讀那一欄的人會以為「這一招不造成傷害」。
   *
   * 寫入點只有兩處，兩處都是**引擎自己算完之後**的最終值（含弱點／抵抗力／各種加減傷）：
   *   ① engine ATTACK 主管線的傷害套用點（**指派**，等同於「每次攻擊開始時歸零」）
   *   ② effects.ts 的中央 `dealAttackDamageToTarget`（**累加**，因為它可能在同一次
   *      攻擊裡被呼叫多次，而且往往發生在 RESOLVE_SELECTION 之後的後續 action）
   * ⚠ 只計「攻擊方 → 對手戰鬥位」的招式傷害：備戰狙擊、自傷、放置傷害指示物都不算。
   */
  attackDamageToDefActive?: number;
  /**
   * ⭐v6.530 引夢貘人｜白日夢：本動作中「從手牌將能量附於受到白日夢的寶可夢」的玩家座位。
   *   效果（例：碧綠之舞的抽 1 張）處理完、沒有待選視窗時，applyAction 出口把該玩家的回合結束（官方 Q&A，鬼之假面×白日夢）。
   *   通常在同一個動作的出口就刪掉；只有效果還開著選擇視窗時才暫留到解完那個動作。
   */
  daydreamEndTurnPending?: 0 | 1;
  /**
   * ⭐v6.595 兩步出招：已通過出招前的擲硬幣判定（招式失敗／混亂，正面），正在等玩家做「若希望／借哪一招」的選擇。
   *   引擎只接受同一招的 ATTACK（見 $lib/game/attack-gate.ts）；那一次 ATTACK 不重擲、用完就清掉。
   */
  attackGatePassed?: { idx: 0 | 1; attackIndex: number; turn: number; at?: number } | null;   // at＝通過時的 log 長度（只用來區分同回合同招的兩次通過）
  /** 目前場上的競技場牌（Stadium） */
  activeStadium?: CardInstance;
  /**
   * v2.244 場上 stadium 的擁有者（0=P1, 1=P2）。
   * PTCG 規則：stadium 從場上移除時（被覆蓋 / 被招式效果丟掉）放回擁有者的棄牌堆。
   * 一律在 activeStadium 被設定時同步設定本欄；activeStadium 被清為 undefined 時亦清掉。
   */
  activeStadiumOwnerIdx?: 0 | 1;

  /**
   * v6.084「兩張合一」競技場（M6 傳說的海溝／山頂／熔岩洞）的**第二張實體卡**。
   *
   * 官方這三張場地是兩張實體卡拼成一個場地：打出時要同時把手牌裡的兩張放上去，
   * 離場時兩張一起進棄牌區。`activeStadium` 放第一張、本欄放第二張，
   * 與 `activeStadiumOwnerIdx` 同生同滅（一起設、一起清）。
   *
   * ⚠ 刻意放 GameState 頂層而**不是**塞進 CardInstance 內：CardInstance 會經過
   *   序列化／回放／toBareCard 等泛用路徑，漏拆＝複製卡、被 strip＝整張蒸發（v6.000 教訓）。
   * ⚠ 單一物件欄位，不是陣列的陣列 → Firestore 安全（見 T[][] 禁令）。
   */
  activeStadiumPartner?: CardInstance;
  /** 雙方本回合是否已使用競技場效果 [P1, P2] */
  stadiumUsedThisTurn?: [boolean, boolean];
  /**
   * 雙方本回合是否已打出過場地卡 [P1, P2]。
   * PTCG 規則：一回合每位玩家只能打出一張競技場卡（不論目前場上有無場地）。
   * 於 END_TURN 重置 activePlayerIndex 側為 false。
   */
  stadiumPlayedThisTurn?: [boolean, boolean];
  /**
   * v2.149/v2.335 祭典樂舞：本回合是否已保留/使用「祭典會場 + 祭典樂舞 寶可夢」的第 2 次招式 bonus [P1, P2]。
   * 條件：場上有「祭典會場」+ attacker 有「祭典樂舞」特性。
   * → 第 1 次招式打完先設 flag；若無待選擇/待取獎/待補戰鬥位，turnPhase 維持 'main'。
   * → 若第 1 次招式 KO 對手戰鬥位，待 TAKE_PRIZES + SEND_NEW_ACTIVE 後回到 'main' 使用第 2 次招式。
   * 打完第 2 次後正常切 'end'。
   * END_TURN 重置 activePlayerIndex 側為 false（避免跨回合殘留）。
   */
  festivalDanceUsedThisTurn?: [boolean, boolean];
  /**
   * v2.381 BUG FIX：祭典樂舞「第 2 次招式已用過」flag。
   *
   * 原本只用 festivalDanceUsedThisTurn 控管，但有 bug：第 2 次招式 KO 後，
   * TAKE_PRIZES / SEND_NEW_ACTIVE 觸發 maybeResumeFestivalDanceSecondAttack 時，
   * 看 festivalDanceUsedThisTurn=true + canResume true → 又把 turnPhase 設為 main，
   * 開放第 3 次攻擊。
   *
   * 此 flag 在「第 2 次招式正式進入 main 階段」時 set 為 true，maybeResume 看到此 flag
   * 已 true 就不再開窗。END_TURN 與 festivalDanceUsedThisTurn 一同清除。
   */
  festivalDanceSecondAttackUsed?: [boolean, boolean];
  /**
   * 第一次招式已用，尚可選第二次或者結束回合。
   * 保留第一招索引供祭典樂舞驗證來源。舊盤面可能只有原卡號、沒有 IID 或特性名。
   */
  festivalDancePendingSecondAttack?: {
    idx: 0 | 1; attackIndex: number; originalCardId: string; originalIid?: string; sourceName?: string;
  } | null;
  /**
   * 我方上次結束自己回合時，對手剩餘獎賞張數的快照 [P1 側快照, P2 側快照]。
   * 比較 snapshot vs 目前 opp 獎賞張數差即可得知「對手上個回合是否取得過獎賞（= 自己寶可夢是否在對手回合被擊倒）」。
   * 用於「不公印章」等需要『前一回合對手取過獎賞』判定的卡牌。
   * 初始值 [6, 6]（雙方都還沒結束過自己的回合，視為對手沒取過獎賞）。
   */
  oppPrizesAtMyLastTurnEnd?: [number, number];
  /**
   * 我方「這個回合開始時」對手剩餘獎賞張數的快照 [P1 側快照, P2 側快照]。
   * 與 oppPrizesAtMyLastTurnEnd 對比判定自 KO：
   *   - TurnStart < LastTurnEnd → 對手在他們剛結束的回合取過獎賞（= 對手回合擊倒我方）
   *   - TurnStart == LastTurnEnd 但當下 opp.prizes 更少 → 自己這個回合內自 KO（不該觸發不公印章）
   * 於 END_TURN 時由「下一個 activePlayer」快照 opp.prizes.length。
   * 初始值 [6, 6]。
   */
  oppPrizesAtMyTurnStart?: [number, number];
  /**
   * v2.246：完整 KO cause tracking — 區分「對手用招式 KO」vs「對手用主動特性 KO」。
   *
   * PTCG 規則情境（從 victim 視角）：
   *   - 招式 KO：對手用招式造成的傷害（含弱抗、tool 加成、反彈傷害）使我方寶可夢 KO
   *   - 主動特性 KO：對手用主動特性（如黑夜魔靈|咒詛炸彈、願增猿|腎上腺腦力）KO 我方寶可夢
   *   - checkup KO：寶可夢檢查階段（中毒、灼傷、checkup 觸發特性如冰冷之帳）— **不算**
   *   - 自 KO：自己 KO 自己的寶可夢（攻擊方自爆）— **不算**「對手 KO 我方」
   *
   * 用途：
   *   - 4 張原始觸發條件（扭轉乾坤、不公印章、八朔、阿波羅）：
   *     attackKOd + abilityKOd > 0 → 條件滿足
   *   - 3 張 revenge-damage（復仇刀鋒、捲土重來、嫉妒業火）卡面寫「因招式的傷害昏厥」：
   *     oppDamageKOdMe* > 0（嚴格只算招式的「傷害」昏厥；v6.577 起嫉妒業火也是）
   *   - 阿波羅另需 rocket 計數（victim 為「火箭隊的」寶可夢）
   *
   * 計數時機：每次 attack/ability KO 在 engine 內呼叫 recordOppKO helper
   *   （效果產生 KO 即記，與 prize 計算同步）。
   * Snapshot：END_TURN handler 開頭（checkup *之前*）將 thisTurn → InLastOppTurn 並 reset。
   */
  oppAttackKOdMeThisTurn?: [number, number];     // 對手用招式 KO 我方寶可夢的計數（victim 視角）
  oppAbilityKOdMeThisTurn?: [number, number];    // 對手用主動特性 KO 我方寶可夢的計數
  oppAttackKOdMyRocketThisTurn?: [number, number];  // 同上但只計火箭隊寶可夢
  oppAbilityKOdMyRocketThisTurn?: [number, number]; // 同上但只計火箭隊寶可夢
  // v5.274 赫普家族專屬計數 — 給「赫普的朽木妖|恐怖復仇」用
  //   卡面: 「若自己的『赫普的寶可夢』因招式的傷害而【昏厥】了」 → 必須只計「赫普的」KO
  oppAttackKOdMyHopThisTurn?: [number, number];
  oppAbilityKOdMyHopThisTurn?: [number, number];
  // v5.926 傷害KO專屬計數（復仇家族「因招式的傷害而昏厥」用，只算傷害KO，不含效果KO=放/移指示物/直接昏厥）
  oppDamageKOdMeThisTurn?: [number, number];
  oppDamageKOdMyHopThisTurn?: [number, number];
  oppDamageKOdMyAxiangThisTurn?: [number, number]; // v5.928 阿響家族(一力反攻)
  // 對手剛結束回合的 snapshot（在 END_TURN 開頭、checkup 之前 snap）
  oppAttackKOdMeInLastOppTurn?: [number, number];
  // v5.911 輪番狂攻(故勒頓):記錄「古代」寶可夢使招的 iid(遊戲層級,存活至該寶可夢 KO 離場後),
  //   供「在上個自己的回合,若這隻寶可夢以外的古代寶可夢使用了招式」判定(不能只掃場上,KO 會漏)。
  /**
   * v5.911 輪番狂攻：本回合「古代」寶可夢使過招的 iid（遊戲層級，存活至該寶可夢 KO 離場後）。
   *
   * ⚠**v6.056：型別由 `[string[], string[]]` 改為 `{ p1, p2 }` —— Firestore 禁止巢狀陣列**
   *   （array 的元素不可以再是 array；map 裡包 array 才可以）。原本的形狀讓
   *   `startGame` / `pushGameState` 的寫入被 Firestore 整包拒收
   *   （`Nested arrays are not supported`），**休閒線上從 v5.911 起完全建不起對局**，
   *   而且錯誤只進 console → 畫面永遠停在「⏳ 雙方已準備」。
   *   同型前例：`mulliganRevealedHands`（v3.741 / v2.84）也是為了這條規則改成 `{ p1, p2 }`。
   *   新增 per-player 陣列欄位時**一律用 `{ p1, p2 }`，不要用 `T[][]`**（有 lint Check W 擋）。
   */
  ancientAttackedIidsThisTurn?: { p1: string[]; p2: string[] };
  ancientAttackedIidsLastSelfTurn?: { p1: string[]; p2: string[] };
  /**
   * ⭐v6.428 玩家層級「這個回合／上個自己的回合，自己的寶可夢使出的招式名稱」。
   *   給卡面主詞是「自己的寶可夢」的招式冷卻用（仙子伊布ex｜天仙石、騎拉帝納｜渾沌匍匐）：
   *   實體上的 attackUsedLastSelfTurn 會隨那一隻離場消失，這裡不會。
   *   形狀用 `{ p1, p2 }`（Firestore 禁巢狀陣列，同上）。
   */
  attackNamesUsedThisTurn?: { p1: string[]; p2: string[] };
  attackNamesUsedLastSelfTurn?: { p1: string[]; p2: string[] };
  /**
   * ⭐v6.429 自己擺到牌庫頂、所以自己合法知道的那幾張（暗碼迷的解讀、夜間學院）。
   *   讀寫一律走 deck-top-known.ts（含「牌庫被動過就作廢」的驗證）；只給擺牌的那一方自己用。
   *   形狀 `{ p1?, p2? }`（Firestore 禁巢狀陣列）。不影響任何規則判定。
   */
  deckTopKnown?: { p1?: { iids: string[]; restSig: string }; p2?: { iids: string[]; restSig: string } };
  oppAbilityKOdMeInLastOppTurn?: [number, number];
  oppAttackKOdMyRocketInLastOppTurn?: [number, number];
  oppAbilityKOdMyRocketInLastOppTurn?: [number, number];
  /**
   * v6.191 玳蘿（M-P 214/M-P）——「上個對手的回合自己的『超級進化寶可夢【ex】』昏厥了」。
   * 與火箭隊／赫普／阿響家族同 pattern：thisTurn 累積 → END_TURN 換手時快照成 InLastOppTurn。
   * 判準與整個家族一致：只計對手主回合中的招式 KO ＋ 主動特性 KO，
   * 不含寶可夢檢查階段（中毒／灼傷／冰冷之帳）—— 檢查階段不屬於任何一方的回合。
   * 「超級進化寶可夢【ex】」的判定走中央述詞 isMegaExCard（selection-filter.ts）。
   */
  oppAttackKOdMyMegaExThisTurn?: [number, number];
  oppAbilityKOdMyMegaExThisTurn?: [number, number];
  oppAttackKOdMyMegaExInLastOppTurn?: [number, number];
  oppAbilityKOdMyMegaExInLastOppTurn?: [number, number];
  // v5.274 赫普家族 snapshot
  oppAttackKOdMyHopInLastOppTurn?: [number, number];
  oppAbilityKOdMyHopInLastOppTurn?: [number, number];
  // v5.926 傷害KO專屬 snapshot
  oppDamageKOdMeInLastOppTurn?: [number, number];
  oppDamageKOdMyHopInLastOppTurn?: [number, number];
  oppDamageKOdMyAxiangInLastOppTurn?: [number, number]; // v5.928 阿響家族 snapshot
  /**
   * v2.245：對手剛結束回合的「主回合結束時」（寶可夢檢查 *之前*）的對手獎賞張數快照 [P1, P2]。
   *
   * PTCG 規則：「上個對手的回合自己的寶可夢昏厥了才可使用」這類觸發條件
   *   （吉雉雞ex|扭轉乾坤、不公印章、八朔、火箭隊的阿波羅 等）
   * 只計算「對手主動行動 KO」（招式 / 主動特性），不含寶可夢檢查階段的中毒/灼傷/
   * 雪妖女冰冷之帳 等。
   *
   * 因為寶可夢檢查不屬於任何玩家的回合，此 snapshot 必須在 checkup *之前* 取，
   * 才能正確區分「對手主動 KO」vs「checkup 階段被動 KO」。
   *
   * 取點：END_TURN handler 開頭（在 checkup 區塊之前）。
   *   newMainEnd[oppIdx] = players[aIdx].prizes.length
   *   （aIdx = 結束回合的玩家；oppIdx = 即將進入新回合的玩家）
   *
   * 用法：在 oppIdx 視角下，比較 oppPrizesAtMyLastTurnEnd[me] vs oppPrizesAtMainEnd[me]。
   * 若 MainEnd < LastTurnEnd → 對手在他們的主回合中取過獎賞（= 我方寶可夢被對手主動 KO）。
   * 初始值 [6, 6]。
   */
  oppPrizesAtMainEnd?: [number, number];
  /** v2.78 莊嚴之劍 — 本回合自方已使出的支援者卡 tags。END_TURN 重置。
   *  v2.84：改 object 結構（p1/p2）避開 Firestore nested array 不允許的限制。 */
  supporterTagsUsedThisTurn?: { p1: string[]; p2: string[] };
  /** v2.78 帝牙海獅｜凍結獠牙 — 對手能量 ≤2 寶可夢無法用招式（player-level lock）。 */
  lowEnergyCantAttackNextTurn?: [boolean, boolean];
  lowEnergyCantAttackThisTurn?: [boolean, boolean];
  /**
   * v2.70：我方上次結束自己回合時，自己棄牌堆中「火箭隊的」寶可夢數量的快照 [P1, P2]。
   * 與 rocketInMyDiscardAtMyTurnStart 對比，偵測「對手的回合內我方有火箭隊寶可夢被擊倒」。
   * 用於「火箭隊的阿波羅」等 gate 條件（類似不公印章，但只認火箭隊寶可夢）。
   * 只計 supertype === 'Pokemon' 且 name 以「火箭隊的」開頭的卡片。
   * 初始值 [0, 0]（遊戲開始時棄牌堆為空）。
   */
  rocketInMyDiscardAtMyLastTurnEnd?: [number, number];
  /**
   * v2.245：對手主回合結束時（寶可夢檢查 *之前*）我方棄牌堆中火箭隊寶可夢數量快照 [P1, P2]。
   * 與 oppPrizesAtMainEnd 同 pattern；用於火箭隊的阿波羅，排除 checkup 階段 KO。
   * 取點：END_TURN handler 開頭。newRocketMainEnd[oppIdx] = countRocketPokeInDiscard(players[oppIdx]).
   * 初始值 [0, 0]。
   */
  rocketInMyDiscardAtMainEnd?: [number, number];
  /**
   * v2.70：我方「這個回合開始時」自己棄牌堆中「火箭隊的」寶可夢數量的快照 [P1, P2]。
   * 與 rocketInMyDiscardAtMyLastTurnEnd 對比即可判定「對手上個回合造成過火箭隊寶可夢昏厥」：
   *   turnStart > lastEnd → 對手的回合間自己的火箭隊寶可夢被擊倒 → Apollo 可用
   * 於 END_TURN 時由「下一個 activePlayer」快照其棄牌堆的火箭隊寶可夢數。
   * 初始值 [0, 0]。
   */
  rocketInMyDiscardAtMyTurnStart?: [number, number];
  /**
   * v2.260 Bug #4：古舊能量「對戰中只生效 1 次」減獎追蹤（per-player）。
   * 卡面：「附有這張卡的寶可夢受到對手的寶可夢招式的傷害而【昏厥】時，被獲得的獎賞卡減少 1 張。
   *   對戰中，自己的『古舊能量』的這個效果只生效 1 次。」
   * [P1, P2] — 該玩家附有古舊能量的寶可夢被 KO 並觸發過 -1 後設為 true。
   * 之後即使另一隻附古舊能量的寶可夢被 KO 也不再 -1。
   * 初始值 [false, false]。
   */
  ancientEnergyMinusOneUsed?: [boolean, boolean];
  /**
   * v5.769：被本次招式『傷害』KO 的對手戰鬥位的能量 iid 快照（能量此刻已在該方棄牌區）。
   * 官方順序「招式效果先於昏厥結算」→ 戲法舞步/反轉之風等「搬移對手戰鬥位能量」POST 效果在主 KO 已移除
   * 戰鬥位後仍能從棄牌區取回改附/回手。每次 ATTACK 開頭清空、KO 移除戰鬥位前寫入。
   */
  _koDefenderSnapshot?: { idx: 0 | 1; inst: CardInstance } | null;
  // v5.918 獵斑魚｜潛者捕捉:中央累積被對手招式傷害KO的【水】寶可夢待確認的「基本水能量放回手牌」,
  //   於 dispatcher 末端 flush 成 modal-choice 鏈(多隻一組組問)。
  _diverCatchQueue?: { ownerIdx: 0 | 1; koName: string; heldEnergy: CardInstance[] }[];
  /**
   * ⭐⭐⭐ v6.355「獎賞結算完之後才輪到的 on-KO 特性」待觸發佇列（耿鬼ex｜死亡宣告）。
   * 入列：effects.fireDefenderOnKO ④ 段／engine 主 ATTACK 管線（都走 firePassiveOnKoAfterPrize）。
   * 出列：engine.sanityKOSweep 開頭的 drainOnKoAfterPrize（全站**唯一** drain 點）——
   *       它必然在該次 action 全部 addPendingPrize 之後 ⇒ 兩條 KO 管線的時機由同一行決定。
   * ⚠ drain 的第一步就整個清空 ⇒ 結構上不可能再入／雙觸發。
   */
  _onKoAfterPrize?: { ability: string; dIdx: 0 | 1; aIdx: 0 | 1; koInst: CardInstance; attackerIid?: string }[];
  /**
   * v2.70：copy-attack（例如 火箭隊的謎擬Ｑ｜扮晶晶酒）在 ATTACK_PRE 階段
   * 記下被複製招式的 effectKey（格式 `對手卡名|招式名`），好讓 ATTACK_POST
   * 可以轉接呼叫被複製招式的 POST（包含 pendingSelection 類附加效果）。
   * 必須在呼叫方自己的 POST 最末清空，否則下一招會重複觸發。
   */
  /**
   * v6.337：借招**堆疊**（原本是單一 `pendingCopyAttackKey`）。
   *   借招可以鏈式（官方 PTCG_RULES L2276~2277），PRE 由外而內逐層 push，
   *   POST 由 `copyAttackPostDispatch` 逐層 shift 回放 ——
   *   舊的單一欄位會讓中間層的 POST 被整個跳過（例：揮指借高傲指令時，
   *   「把翻開的卡放回牌庫並重洗」那段永遠不會執行）。
   * ⚠ 這是單次 applyAction 內的暫時欄位（PRE 設、POST 清），不會跨同步保留。
   */
  pendingCopyAttackKeys?: string[];
  /**
   * ⭐v6.703（審查 P2-2）：與 pendingCopyAttackKeys 一一對齊的「被借招式的原卡號＋招式索引」。
   *   同名同招、不同印刷卡面不同（皮卡丘ex｜十萬伏特 M6a 要丟光能量、MC 不用）⇒ 借來的 POST 要讀被借的那一張。
   *   ⚠ 單次 applyAction 內的暫時欄位（PRE push、POST shift），陣列裡是物件（Firestore 允許）。
   */
  pendingCopyAttackSources?: { cardId: string; attackIndex: number }[];
  /** ⭐v6.703：POST 轉接呼叫被借招式的 POST 期間，標記「此刻在執行哪一張印刷的哪一招」（faceAttackEffect 讀它）。呼叫結束即清除。 */
  _activeCopySource?: { cardId: string; attackIndex: number };
  /**
   * v2.124：END_TURN 中途若有 self-KO（中毒/灼傷/雪妖女冰冷之帳），剩餘 checkup
   * 與 finalize（清旗標 + 切換玩家）需要等被 KO 方補完戰鬥位後才繼續。
   * 此欄位記錄「正在結束回合的玩家 idx」；SEND_NEW_ACTIVE handler 偵測到此值
   * 不為 undefined → 補完後呼叫 finalizeEndTurn 完成切換玩家。
   */
  endTurnContinueAfterKO?: 0 | 1;
  /**
   * v2.124：搭配 endTurnContinueAfterKO 使用。SEND_NEW_ACTIVE re-dispatch END_TURN
   * 完成 finalize 時，跳過所有寶可夢 checkup（毒/灼/睡/麻/雪妖女）— 因為這些已經
   * 在第一次 END_TURN 跑過了，不可重複觸發傷害。
   */
  endTurnSkipCheckup?: boolean;
  /** v5.426：checkup 放指示物特性（冰冷之帳/揚沙等）是否已於本次 END_TURN 執行過。
   *  與 endTurnSkipCheckup 解耦：status-KO 提早 return + re-dispatch(skipCheckup) 後，
   *  status 區跳過但本旗標仍為 false → 特性區照常執行一次。finalize 時清除。 */
  endTurnCheckupAbilitiesDone?: boolean;
  // >>> v6637-checkup-state
  /** 寶可夢檢查的可序列化續接；回合方保留，順序由下一回合玩家決定。 */
  pokemonCheckup?: {
    endingIdx: 0 | 1;
    remaining: { id: string; kind: 'status' | 'frost' | 'sand'; ownerIdx: 0 | 1 }[];
    causes: Record<string, string>;
  };
  /** 完整檢查後，等順序／獎賞／補位視窗結束再完成換回合。 */
  endTurnCheckupResume?: boolean;
  /** 只活於本次 action：已按恢復當下快照處理的好眠，不讓出口重算恢復。 */
  _checkupHealsHandled?: Record<string, boolean>;
  // <<< v6637-checkup-state
  /** ⭐v6.550（v6550-turn-end-before-checkup）：回合快照（InLastOppTurn 等）已輪替 ⇒ 重送 END_TURN 不再跑（原本借用 endTurnSkipCheckup）。 */
  endTurnSnapshotDone?: boolean;
  /** ⭐v6.550：寶可夢檢查之前的「回合結束時」效果區已跑完。 */
  endTurnEffectsDone?: boolean;
  /** ⭐v6.550：這次補位是回合結束時效果造成的昏厥（寶可夢檢查之前）⇒ 補完重送 END_TURN 照常做寶可夢檢查。 */
  endTurnPreCheckupStop?: boolean;
  /** ⭐v6.502：第一次 END_TURN（寶可夢檢查前）當下的戰鬥寶可夢 iid（null＝當時空著）。力之沙漏只問這一隻；
   *  寶可夢檢查後才補上場的寶可夢不是「回合結束時在戰鬥場」。finalize 時清除。 */
  endTurnActiveIidAtEnd?: string | null;
  /**
   * v3.892：attack-time snapshot — 攻擊宣告時對手場上是否有花之帷幔（謝米）。
   * 由 engine.ts ATTACK handler 在 PRE 之前 set，POST 後清掉。
   * hitBenchPickPost / hitBenchAll 入口 check 此 flag — true 時對對手備戰整段 skip。
   *
   * 理由：PTCG 規則「招式效果同時 resolve」— 即使謝米被招式 KO，
   * 攻擊宣告當時花之帷幔有效，備戰寶可夢仍應免疫此招式傷害。
   * POST 階段 defender.active 可能已 KO=null，無法事後判定，故需 snapshot。
   *
   * Transient：每次 attack flow 後 clear，不持久化（連線對戰 / 存檔不需考慮）。
   */
  _attackTimeOppFlowerVeil?: boolean;
  /** v5.987 美納斯|平穩境地 attack-time snapshot：宣告當時各玩家是否有生效中平穩境地。
   *   PTCG「招式效果同時 resolve」— 即使美納斯被同招 KO，宣告當時有效則回手仍被擋(比照花之帷幔)。 */
  _attackTimeCalmGround?: [boolean, boolean];
  /** ⭐v6.541「戰鬥寶可夢回到備戰區」偵測的跨動作記錄：某個動作結束時還有選擇視窗開著，就先記下該動作**之前**的戰鬥寶可夢，
   *  等視窗都解完、沒有視窗的那一個動作出口再比對（急進開關／希嘉娜的信賴 換位後還要選能量，原本前後比對看不到換位）。純量物件。 */
  _retreatWatch?: { p: 0 | 1; iid: string };
  /**
   * ⭐v6.554（v6554-discard-announce）：一連串動作（有選擇視窗時跨多個 action）開始時雙方棄牌區的 iid 與 log 長度。
   *   能量鏈等效果會把卡「暫放」在棄牌區再搬走 ⇒ 只在整串動作結束（沒有待選視窗）時比對，才不會把暫放誤報成丟棄。
   *   px：這一串裡打出的訓練家本身（由「使用了」那一行交代，不列）。
   *   h1／h2：起點那一刻的場面「卡 iid → 所在寶可夢 iid」（昏厥時身上的卡一起進棄牌區，不重複列）。
   *   純資料（物件與字串陣列，不是巢狀陣列）；整串結束即刪除。
   */
  _discardWatch?: { p1: string[]; p2: string[]; logLen: number; h1: Record<string, string>; h2: Record<string, string>; px?: string[] };
  /** ⭐v6.545 最近一次在場的「零之大空洞」的持有人（場地被換掉後仍要知道「持有人先丟」的持有人是誰）。 */
  _voidHolderIdx?: 0 | 1;
  /** ⭐v6.541 衝浪手選「先使用全能變身」時延後的「抽到手牌 5 張」：等特性（選擇視窗）解完，由 applyAction 出口補抽。值＝要抽牌的玩家。 */
  _surferDeferredDraw?: 0 | 1;
  /**
   * ⭐v6.672 九尾｜障眼法：本 action 內「被昏厥但對手無法獲得獎賞卡」的持有方（p1＝0、p2＝1）。
   *   消費點：奇跡之吻（miracleKissOnActiveFaint）、KO 時多拿獎賞的招式（bonusPrizeIfKOPost）——卡面「對手也無法獲得獎賞卡」連加碼也不給。
   *   ⚠ Transient：applyActionImpl 出口統一 delete（哨兵 v6672-blind-ko-transient）；寫入只走 effects.ts markBlindKoNoPrize。
   */
  _blindKoNoPrize?: { p1?: boolean; p2?: boolean };
  /**
   * ⭐v6.771（站長 2026-12-27 判定第 2 題；官方 Q&A：幸運頭盔／希望護身符／死亡宣告 × 九尾）：
   *   障眼法生效中的寶可夢昏厥 ⇒ 獎賞先記在這裡，等「受到傷害時／昏厥時」的效果（含選擇視窗）全部處理完，
   *   才由 effects.settleBlindKoPrizes 數一次手牌決定給不給。沒有障眼法的昏厥不會寫這個欄位。
   *   heldVerdict＝勝負要等這一筆才能判（昏厥方也沒有寶可夢可上場、同時還有選擇視窗）。
   */
  _blindKoPrizes?: Array<{ ownerIdx: 0 | 1; takerIdx: 0 | 1; prizes: number; wasActive: boolean; name: string; heldVerdict?: boolean }>;
  /** ⭐v6.771 這一輪昏厥處理中，障眼法持有方已經拿進手牌的獎賞張數（數手牌時要扣掉；沒有障眼法時不寫）。 */
  _blindKoTaken?: { p1?: number; p2?: number };
  _counterMoveSrcIids?: string[];  // v5.947 本 action 因「移動/改放傷害指示物」(非治療)而減傷的來源 iid;markHealsByDamageDecrease 跳過不誤標 healedThisTurn
  /**
   * ⭐v6.369 站長裁定 六-5：本 action 內「寶可夢檢查的中毒／灼傷」對某隻寶可夢**增加**的
   * damage 累計（iid → 累計增加量）。markHealsByDamageDecrease 的 diff 基準必須是
   * 「**回血發生的前一刻**」而不是「這個 action 開始時」——否則同一個 END_TURN 裡
   * 「中毒 +10 → 被『禁止恢復HP』中央閘擋下的恢復」回捲時會把中毒那 10 點一起捲掉
   * （v6.354 守衛 K4 當時把這個偏差記錄下來並等站長裁示）。
   * ⚠ 只記「中毒／灼傷」這兩格 —— 它們是唯一會在**同一個 action 內**排在引擎內部恢復
   *   （卡比獸｜好眠）**之前**的傷害來源。
   * ⚠ Transient：唯一消費點 markHealsByDamageDecrease 之後，由 applyActionImpl 統一 delete。
   * ⚠ Firestore 禁令：物件 map（iid → number），不是巢狀陣列、也不是 per-player 陣列。
   */
  _v6369CheckupDmgUp?: Record<string, number>;
  /**
   * v5.186：抵抗之幕 attack-time snapshot — 攻擊宣告時對手場上是否有火箭隊的急凍鳥（抵抗之幕）。
   * 仿花之帷幔 pattern：規則上「招式效果同時 resolve」，急凍鳥被同招式 KO 後備戰仍應免疫此招式效果。
   * canApplyAttackEffectToTarget 內 OR fallback 讀此 snapshot。
   * Transient：每次 attack flow 後 clear。
   */
  _attackTimeOppRocketVeil?: boolean;
  /**
   * v5.237：球形盾牌 attack-time snapshot — 攻擊宣告時對手場上是否有蟲甲聖（球形盾牌）。
   * 仿花之帷幔 / 抵抗之幕 pattern：規則上「招式效果同時 resolve」，蟲甲聖被同招式 KO
   * 後備戰仍應免疫此招式的傷害與效果。resolveBenchGuard 內 OR fallback 讀此 snapshot。
   * Transient：每次 attack flow 後 clear。
   */
  _attackTimeOppBugShield?: boolean;
  /**
   * v5.325：太古防壁 attack-time 能量快照 — 攻擊宣告時攻擊方戰鬥寶可夢的能量單位數。
   * 太古防壁「能量為 N 個以下」依【發動攻擊宣告時】計，不計入招式自身丟棄（判例）。
   * engine ATTACK 宣告時 totalEnergyUnits 算一次；engine active 路徑 + defense snipe 路徑共讀。
   * Transient：每次 attack flow 後 clear。
   */
  _attackTimeAttackerEnergyUnits?: number;
  /**
   * ⭐v6.357 站長裁定 C-7：field-wide 受傷反擊的 attack-time snapshot（比照 _attackTimeCalmGround）。
   * key＝座位（p1＝玩家 0、p2＝玩家 1）；內容＝該側**備戰**上「宣告當時特性生效中」的
   * field-wide 反擊持有者。消費點 fireFieldWideRetaliation 以「當下盤面 ∪ 本快照」觸發，
   * 並以持有者 iid 去重。Transient：每次 attack flow 後 clear
   * （pendingSelection 還在時保留到 resolver 跑完）。
   *
   * ⚠⚠**v6.359：型別由 `[Snapshot[], Snapshot[]]` 改成 `{ p1, p2 }` —— Firestore 禁止巢狀陣列**
   *   （array 的元素不可以再是 array；map 裡包 array 才可以）。v6.357 首版寫成 tuple-of-array，
   *   由 `scripts/test-firestore-nested-array.mjs` 抓出來。
   *   同型事故 **v6.056**：v5.911 的 `ancientAttackedIidsThisTurn` 宣告成 `[string[], string[]]`，
   *   讓 `startGame` / `pushGameState` 每一次寫入都被 Firestore 整包拒收
   *   （`Nested arrays are not supported`）⇒ **休閒線上完全建不起對局**，
   *   而且錯誤只進 console → 畫面永遠停在「⏳ 雙方已準備，遊戲即將開始⋯」。
   *   ⚠ 不要以為「反正 attack flow 結束就清掉了所以寫不進房間」：招式開 picker 時本欄位
   *     **刻意跨 dispatch 保留**給 resolver（見 engine.ts 的 clear 條件 `!next.pendingSelection`），
   *     那一份 state 正是會被推上房間的那一份。
   *   同型前例：`mulliganRevealedHands`（v3.741 / v2.84）、`ancientAttackedIidsThisTurn`（v6.056）。
   *   ⭐ per-player 欄位**一律用 `{ p1, p2 }`，不要用 `T[][]`**；seat→key 的中央 helper 是
   *     engine.ts 的 `ancientKey(idx)`（effects 側因為會造成循環 import，沿用
   *     v2750_h_wave2_full.ts 既有寫法 `[idx === 0 ? 'p1' : 'p2']`）。
   */
  _attackTimeFieldWideRetal?: { p1: FieldWideRetalHolderSnapshot[]; p2: FieldWideRetalHolderSnapshot[] };
  /**
   * ⭐⭐⭐v6.533「受到招式傷害時」的效果在**招式效果全部處理完之後**才結算（官方 Q&A：
   *   戲法舞步把扣殺能量改附他處 ⇒ 不放指示物；螺旋關節先把能量放回手牌 ⇒ 甲殼刺選不到；
   *   退化光線先退化 ⇒ 尖刺盔甲不生效；彎曲／夾尾巴逃跑讓攻擊方離場 ⇒ 不放；控制輪回備戰 ⇒ 照放；
   *   推倒把持有者換到備戰 ⇒ 照樣觸發）。
   * 有招式效果的招式（v6.490 延後昏厥模式）在傷害當下只記一筆，由 engine.settlePendingOnDamaged
   * 在 drainPendingAttackKo 之前（ATTACK 末端／RESOLVE_SELECTION 鏈結束／action 尾段保險）逐筆重判結算。
   * 純資料（物件陣列，不是巢狀陣列）；END_TURN 另有安全清除。
   */
  // >>> v6549-pending-effect-ko-type
  /**
   * ⭐v6.549（站長 2026-10-12 裁定第 10 項「要改」；官方 PTCG_RULES L2198 櫻花魚｜漸強波 × 耿鬼ex｜侵蝕詛咒：
   * 「此情況應先處理招式『漸強波』造成的傷害，再處理櫻花魚的[昏厥]」）：
   * 招式進行中（含選擇視窗鏈）因「從手牌附能」觸發的反應（侵蝕詛咒）把寶可夢放到 HP 0 ⇒ 不當場昏厥，
   * 記在這裡，招式效果全部結束時（drainPendingAttackKo 之後）由 engine.drainPendingEffectKo 逐筆重判結算。
   * 純資料（物件陣列，不是巢狀陣列）。
   */
  _pendingEffectKo?: Array<{ actorIdx: 0 | 1; targetIid: string; kind: string; label: string }>;
  // <<< v6549-pending-effect-ko-type
  _pendingOnDamaged?: Array<{
    aIdx: 0 | 1; dIdx: 0 | 1;
    /** 受到傷害的那一隻（持有者）與使出招式的那一隻 */
    holderIid: string; attackerIid: string | null;
    baseDamage: number;
    /** ⭐v6.534：受傷時在**備戰**（狙擊）⇒ 只有「不限戰鬥場」的受傷反擊（ANYWHERE_RETALIATION，快掃拳返）會觸發 */
    benchHit?: boolean;
    /** 宣告當時的 field-wide 反擊持有者快照（_attackTimeFieldWideRetal 在 action 結束時就清掉，跨選擇視窗要自己帶著） */
    fieldWide?: { p1: FieldWideRetalHolderSnapshot[]; p2: FieldWideRetalHolderSnapshot[] };
    /** 多目標同時受傷時，這隻戰鬥寶可夢符合的反擊對象條件。 */
    fieldWideQualifiedAtHit?: string[];
    /** ⭐v6.771 持有者選了「先處理哪一項」：pick＝剛選的那一步、done＝已經單獨跑完的步驟（engine.onDamagedSteps 的 id）。 */
    pick?: string;
    done?: string[];
  }>;
  /**
   * ⭐v6.368 站長裁定 六-10（逐字：「一起修」）：伊裴爾塔爾（那張卡唯一的特性）的 attack-time snapshot
   * （比照 _attackTimeCalmGround／_attackTimeOppFlowerVeil，同一個「宣告當時」家族）。
   * 卡面逐字（static/cards/M6a.json，M6a 079/103，id 19991）：
   *   「只要這隻寶可夢在場上，對手的戰鬥寶可夢的HP無法恢復。」
   * key＝座位（p1＝玩家 0、p2＝玩家 1）；值＝該側**宣告當時**是否有生效中的持有者
   * （判準走中央述詞 hasEffectiveLifeRestraintOnSide，本檔不再寫第二份）。
   * 消費點 isHealBlockedFor 以「當下盤面 OR 本快照」判定 ⇒ 持有者被同一招打死離場，
   * 這一次招式裡的恢復仍然被擋（PTCG「招式效果同時 resolve」）。
   * Transient：每次 attack flow 後 clear（pendingSelection 還在時保留到 resolver 跑完）。
   * ⚠⚠ per-player 一律 { p1, p2 }，禁止 T[][]（Firestore 禁巢狀陣列；v6.056 事故）。
   */
  _attackTimeLifeRestraint?: { p1: boolean; p2: boolean };
  // >>> v6373-as-of-declaration-holders-type
  /**
   * ⭐⭐⭐v6.373 站長裁定 A-3：「宣告當時」家族的**持有者 iid**快照。
   *   既有的 5 份 boolean 快照只記「當時有沒有生效」，分不出持有者後來是
   *   **昏厥離場**（仍算數）還是**被放回手牌／洗回牌庫**（不算數，例：仙子伊布ex｜天仙石）。
   *   ⇒ 補記 iid，判準集中在 src/lib/game/as-of-declaration.ts（全站唯一）。
   *   ⚠ 形狀是 { p1, p2 } 的**物件 map**（Firestore 禁巢狀陣列，v6.056 事故）。
   *   ⚠ transient：設定點與其他 attack-time 快照同一處，清除點在 applyActionImpl 尾段。
   */
  _attackTimeHolders?: { p1: Record<string, string[]>; p2: Record<string, string[]> };
  // <<< v6373-as-of-declaration-holders-type
  /** ⭐v6.771 宣告這一招的寶可夢（iid＋卡號）：獎賞修正照宣告當下的攻擊方判斷，牠已同時昏厥／離場也讀得到。設定、清除與持有者快照同一處。 */
  _attackTimeAttacker?: { iid: string; cardId: string };
}

export interface LogEntry {
  turn: number;
  playerIndex: 0 | 1 | null; // null = 系統訊息
  /** 公開訊息：所有人都看得到（含對手） */
  message: string;
  /**
   * v2.130：私有訊息覆寫（只給 playerIndex 所有者本人看）。
   * 例：忍之利刃 attacker 看「搜到 氣球 加入手牌」，對手看 message=「搜到 一張卡片」。
   * 若未設則所有人都看 message。null/undefined 表示沒有 private 版本。
   */
  privateMessage?: string;
  /**
   * v3.891：產生此 log 的 source inst iid（通常 = state.players[playerIndex].active.iid）。
   * 點擊 log 卡名連結時，UI 端先用此 iid 對應 inst 找 cardId，
   * 解決同名多版本卡（謝米 70HP/80HP 等）誤匹配問題。
   */
  sourceIid?: string;
  /**
   * v5.068：log 產生時的 epoch 毫秒（Date.now()）。
   * UI 端配合 state.gameStartTime 計算「[mm:ss] 訊息」顯示對戰相對時間。
   * Optional — 舊 saved state / 沒設 gameStartTime 的 setup 階段 log 跳過時間戳。
   */
  timestamp?: number;
}

// ── 動作 ────────────────────────────────────────────────────────────────────

export type GameAction =
  // setup 階段（senderIdx 必填 — setup 階段雙方同時行動，需明示來源）
  | { type: 'PLACE_ACTIVE'; iid: string; senderIdx: 0 | 1 }
  | { type: 'BENCH_POKEMON'; iid: string; senderIdx: 0 | 1 }
  | { type: 'FINISH_SETUP'; senderIdx: 0 | 1 }
  /**
   * v6.051 互動式開局：手牌只有閃焰王牌（瞬間爆發力）時的兩個選擇。
   * KEEP     = 用它開局（＝v6.050 以前的唯一行為）
   * MULLIGAN = 視同沒有【基礎】寶可夢，展示手牌後重抽（重抽次數 +1，對手可多抽）
   */
  | { type: 'OPENING_KEEP'; senderIdx: 0 | 1 }
  | { type: 'OPENING_MULLIGAN'; senderIdx: 0 | 1 }
  /** 對手 mulligan 補抽（v4.923）：count = 補抽張數（0 ~ pendingMulliganDraw[senderIdx]），engine 端會 clamp */
  | { type: 'MULLIGAN_DRAW_DECISION'; count: number; senderIdx: 0 | 1 }
  /** v3.74：玩家確認對方的 mulligan 揭示（看完 modal 後按確認）。設 mulliganRevealConfirmed[senderIdx]=true */
  | { type: 'CONFIRM_MULLIGAN_REVEAL'; senderIdx: 0 | 1 }
  /** v5.138：mulligan 補抽後加備戰完成（從 mulliganPostBenchOpen=true 進 playing） */
  | { type: 'FINISH_MULLIGAN_POST_BENCH'; senderIdx: 0 | 1 }

  // 正式對戰
  | { type: 'DRAW_CARD' }
  | { type: 'PLAY_BASIC'; iid: string }          // 從手牌打出基礎寶可夢到備戰區
  | { type: 'PLAY_FOSSIL'; iid: string }         // v2.187 化石 Item 作為 HP60【無】基礎寶可夢放到備戰區
  | { type: 'DISCARD_FOSSIL'; iid: string }      // v2.187 場上化石自主丟棄（非昏厥，對手不抽獎賞）
  | { type: 'ATTACH_ENERGY'; energyIid: string; targetIid: string }
  | { type: 'EVOLVE'; fromIid: string; toIid: string }
  | { type: 'RETREAT'; newActiveIid: string }
  | { type: 'PLAY_TRAINER'; iid: string; params?: Record<string, unknown> }
  | { type: 'RESOLVE_SELECTION'; selectedIids: string[]; senderIdx?: 0 | 1; pendingToken?: number; _retryInjectedFlips?: string[]; _retryBadgeAlreadyAsked?: boolean }  // v5.431 retry 欄位（resolver 內擲幣重試徽章）／v6.175 pendingToken 綁定
  | {
      type: 'ATTACK';
      attackIndex: number;
      discardedEnergyIids?: string[];
      /**
       * v2.119：copy-attack 類招式（如 N的索羅亞克ex｜暗黑底牌）需要玩家先選：
       *   - pokeIid：要複製招式的「源頭」寶可夢（備戰區某隻 N的寶可夢）
       *   - attackIndex：該寶可夢 attacks 陣列的 index
       * 由 UI 層在 initiateAttack 時彈 picker 讓玩家挑；regPre/regPost 讀取此欄位
       * 轉接到被複製招式的 PRE/POST。無傳值時 fallback 為自動挑最高傷害招式。
       */
      copyAttackChoice?: { pokeIid: string; attackIndex: number };
      /**
       * v6.337：借招**鏈**的第 2 層以後（`copyAttackChoice` 是第 1 層）。
       * 借招可以借到另一張借招卡（官方 PTCG_RULES **L2276~2277** 明文允許），
       * 這時單層的 `copyAttackChoice` 表達不了「第 2 層要選哪一招」——
       * 舊版把上一層的 choice 原封往下傳，下一層拿它去索引**別隻寶可夢**的招式陣列
       * （玩家回報：耀閃挑戰→謎擬Ｑ→扮晶晶酒 永遠只會用對手的第 1 招）。
       * ⚠ 消費端一律走 `src/lib/game/copy-attack.ts` 的 `pickCopiedAttack()`，
       *   不要自己讀這兩個欄位（IRON_RULES Rule 38：判準只能有一份）。
       */
      copyAttackChain?: { pokeIid: string; attackIndex: number }[];
      /**
       * v5.165 重試徽章 — 玩家選「保留前次結果」時，engine 用既定的擲幣結果
       * 重跑 ATTACK（透過此欄位 inject 給 regPre，避免重新 random）。
       * regPre（如機關槍合擊）讀取此陣列依序判定 正面/反面。
       */
      _retryInjectedFlips?: string[];
      /**
       * v5.165 重試徽章 — 重跑 ATTACK 時設 true，避免 ATTACK 末端再次 trigger
       * 重試徽章 modal（無限循環防護）。
       */
      _retryBadgeAlreadyAsked?: boolean;
      /**
       * ⭐v6.521 防止昏厥的處理順序（官方 Q&A 綠寶石風暴：倖存鍛鍊器＋不朽身軀同時可用時由持有者選）。
       * 防守方在選擇視窗選完後，引擎帶著這個欄位與剛才的擲幣結果重跑同一招：'ability'＝先特性、'tool'＝先道具。
       */
      _preventKoOrder?: 'ability' | 'tool';
      /**
       * ⭐v6.595 兩步出招的第一步：只做「宣告檢查 → 招式失敗擲幣 → 混亂擲幣」，正面就記下 attackGatePassed 停下來
       * （對戰頁接著開選擇視窗），反面照常失敗。見 $lib/game/attack-gate.ts。
       */
      _gateOnly?: boolean;
    }
  | { type: 'TAKE_PRIZES'; count: number; playerIdx: 0 | 1; senderIdx?: 0 | 1 }
  | { type: 'SEND_NEW_ACTIVE'; iid: string; senderIdx?: 0 | 1 }
  | { type: 'USE_STADIUM' }
  | { type: 'USE_ABILITY'; iid: string; abilityIndex: number }
  // v3.07 Deferred Wave D — 手牌 UI 元件層 hook（3 張）
  // 玩家從手牌主動丟棄 1 張卡 → 觸發場上對應 trigger holder 的特性
  // 例：丟悠哉尾草棒觸發超能妙喵｜誘導之尾；丟基本【火】能量觸發火神蛾｜熱浪鱗粉
  | { type: 'USE_HAND_DISCARD_ABILITY'; triggerCardName: string; discardIid: string }
  // 玩家從手牌主動把『此手牌寶可夢自身』作為 trigger 放上備戰
  // 例：齒輪怪｜緊急迴轉 — 對手場上有 2 階進化時把齒輪怪從手牌放到備戰
  | { type: 'USE_HAND_ABILITY'; cardIid: string; abilityIndex: number }
  | { type: 'END_TURN' };

// ── 效果腳本插槽（M3/M4 填入） ─────────────────────────────────────────────

export interface EffectScript {
  implemented: boolean;
  execute?: (
    state: GameState,
    actorIndex: 0 | 1,
    params?: Record<string, unknown>
  ) => GameState;
}

// v5.055：對手回合動作 panel 用的資料結構（Rule 13 nested array safe）
export interface ActionRecord {
  /** 動作類型 */
  type: 'play_hand' | 'attack' | 'retreat' | 'use_ability' | 'discard';
  /** 卡片 cardId — UI 抓 imageUrl 用 */
  cardId: string;
  /** 補強說明：attack→招式名 / retreat→換誰上場 / use_ability→特性名 */
  extra?: string;
}

export interface TurnActionLog {
  /** 該回合編號（state.turn 當時的值） */
  turn: number;
  /** 該回合按序執行的所有 ActionRecord */
  actions: ActionRecord[];
}
