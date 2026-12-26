// v6.766 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.765）。
//   歷史守衛的還原鏈由新到舊：revert-v6765 先呼叫本檔，把 v6.766 的改動退回 v6.765。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6767IfPresent } from './revert-v6767-setup-limit.mjs';

export const V6766_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.05</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n",
  "pairs": [
   [
    "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.05</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n",
    "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.04</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n"
   ],
   [
    "\n  <header>\n    <h1>PTCG 後台 <span class=\"small\">v2.05</span></h1>\n    <div class=\"header-actions\">\n",
    "\n  <header>\n    <h1>PTCG 後台 <span class=\"small\">v2.04</span></h1>\n    <div class=\"header-actions\">\n"
   ],
   [
    "\n  ['boardIdleDays','幾天沒打就暫時從排行榜與季末排名隱藏（0＝不隱藏）',0,365,1],\n  ['baseGain','定級後：和同分的對手打一場加減幾分（跟打過幾場無關）',5,100,1], ['gapWeight','定級後：分差的影響（%；100＝高分打低分贏很少輸很多，0＝完全不看分差）',0,100,1], ['matchRange','配對：初始分數差',10,2000,1], ['matchRangeStep','配對：每 15 秒放寬',0,1000,1],\n  ['matchRangeMax','配對：最大分數差',10,5000,1],\n",
    "\n  ['boardIdleDays','幾天沒打就暫時從排行榜與季末排名隱藏（0＝不隱藏）',0,365,1],\n  ['stableGain','打很多場的兩個同分玩家，每場約加減幾分（0＝不設下限）',0,60,1], ['matchRange','配對：初始分數差',10,2000,1], ['matchRangeStep','配對：每 15 秒放寬',0,1000,1],\n  ['matchRangeMax','配對：最大分數差',10,5000,1],\n"
   ],
   [
    "\nconst RK_GROUPS = [\n  ['計分', ['placementGames','dailyScoredCap','pairDailyScoredCap','dayResetHour','baseGain','gapWeight','seasonResetRatio','leaderboardSize','boardMinGames','keepPrevSeasonFrames']],\n  ['太久沒打', ['decayEnabled','decayFloor','decayGraceDays','decayPerDay','boardIdleDays']],\n",
    "\nconst RK_GROUPS = [\n  ['計分', ['placementGames','dailyScoredCap','pairDailyScoredCap','dayResetHour','stableGain','seasonResetRatio','leaderboardSize','boardMinGames','keepPrevSeasonFrames']],\n  ['太久沒打', ['decayEnabled','decayFloor','decayGraceDays','decayPerDay','boardIdleDays']],\n"
   ],
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.766';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.765';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "oracle-admin/server_admin_patch.js": {
  "marker": "\n      boardIdleDays: 0,               // ⭐v2.33 幾天沒打就暫時不列入排行榜與季末排名（0＝不隱藏）\n      baseGain: 30,                   // ⭐v2.34（站長 2026-12-26：不應該打得多場就把增減調低）定級後，和同分的對手打一場加減幾分；每一場都一樣，與打過幾場無關\n      gapWeight: 25,                  // ⭐v2.34 定級後，分差的影響（百分比；100＝照 Glicko 原本的預期勝率，0＝完全不看分差）\n      showOppTier: true,              // 對戰中顯示對手階級\n",
  "pairs": [
   [
    "\n      boardIdleDays: 0,               // ⭐v2.33 幾天沒打就暫時不列入排行榜與季末排名（0＝不隱藏）\n      baseGain: 30,                   // ⭐v2.34（站長 2026-12-26：不應該打得多場就把增減調低）定級後，和同分的對手打一場加減幾分；每一場都一樣，與打過幾場無關\n      gapWeight: 25,                  // ⭐v2.34 定級後，分差的影響（百分比；100＝照 Glicko 原本的預期勝率，0＝完全不看分差）\n      showOppTier: true,              // 對戰中顯示對手階級\n",
    "\n      boardIdleDays: 0,               // ⭐v2.33 幾天沒打就暫時不列入排行榜與季末排名（0＝不隱藏）\n      stableGain: 20,                 // ⭐v2.30 打很多場之後，和同分的對手打一場至少加減幾分（0＝不設下限，會一路縮到約 10 分）\n      showOppTier: true,              // 對戰中顯示對手階級\n"
   ],
   [
    "\n      out.boardIdleDays = _rkClampInt(r.boardIdleDays, 0, 365, D.boardIdleDays);\n      out.baseGain = _rkClampInt(r.baseGain, 5, 100, D.baseGain);\n      out.gapWeight = _rkClampInt(r.gapWeight, 0, 100, D.gapWeight);\n      out.showOppTier = r.showOppTier === undefined ? D.showOppTier : r.showOppTier === true;\n",
    "\n      out.boardIdleDays = _rkClampInt(r.boardIdleDays, 0, 365, D.boardIdleDays);\n      out.stableGain = _rkClampInt(r.stableGain, 0, 60, D.stableGain);\n      out.showOppTier = r.showOppTier === undefined ? D.showOppTier : r.showOppTier === true;\n"
   ],
   [
    "\n    }\n    // >>> v234-flat-gain\n    /** 「同分、同樣 RD 的兩個人打一場加減 gain 分」反推 RD。 */\n    let _rkFloorMemo = { gain: -1, rd: 0 };\n",
    "\n    }\n    // >>> v230-stable-gain\n    /** ⭐v2.30（站長 2026-12-25）Glicko-2 打越多場加減越小（約 100 場後同分只剩 ±10，一階要 150 分）⇒ 給一個下限：\n     *   「同分、同樣穩定的兩個人打一場加減 gain 分」反推 RD，計分時 RD 低於它就當作它。只影響之後的對局；資料庫裡存的仍是算出來的真值。 */\n    let _rkFloorMemo = { gain: -1, rd: 0 };\n"
   ],
   [
    "\n    }\n    /** ⭐v2.34 定級後的一場：\n     *   ・自己與對手都用同一個 RD（由 baseGain 反推）與固定波動率 ⇒ 加減只看分差與勝負，和打過幾場、對手是不是新手無關；雙方都定級後，一方加多少另一方就扣多少。\n     *   ・分差只算 gapWeight％：實測（2026-12-26，813 場）分差 100～300 的高分方勝率約 52%，原公式預期 67～80% ⇒ 高分玩家贏 4 分、輸 37 分。\n     *   ・存進資料庫的 RD、波動率仍是 Glicko 原本的算法（定級中的人拿它算、之後要改回去也接得上）。 */\n    function _rkFlatRating(cfg, me, opp, score) {\n      const rd = _rkFloorRd(cfg.baseGain), vol = RK_INIT.vol;\n      return _rkGlicko2({ rating: me, rd, vol }, { rating: me + (opp - me) * cfg.gapWeight / 100, rd, vol }, score).rating;\n    }\n    // <<< v234-flat-gain\n    /**\n",
    "\n    }\n    // <<< v230-stable-gain\n    /**\n"
   ],
   [
    "\n      if (scored) {\n        after = [0, 1].map((i) => {\n          const p = players[i], o = players[1 - i], score = winnerIdx === i ? 1 : 0, x = _rkGlicko2(p, o, score);\n          // ⭐v2.34 定級賽照舊大幅加減（儘快到適合的分數）；定級後改用固定的基本分\n          const rating = _rkIsPlacement(cfg, p.games) ? x.rating : _rkFlatRating(cfg, p.rating, o.rating, score);\n          return { ...x, rating, tier: _rkTierIndex(cfg, rating) };\n        });\n      }\n",
    "\n      if (scored) {\n        const floor = _rkFloorRd(cfg.stableGain), eff = players.map((p) => ({ rating: p.rating, rd: Math.max(p.rd, floor), vol: p.vol }));   // ⭐v2.30\n        after = [\n          _rkGlicko2(eff[0], eff[1], winnerIdx === 0 ? 1 : 0),\n          _rkGlicko2(eff[1], eff[0], winnerIdx === 1 ? 1 : 0),\n        ].map((x) => ({ ...x, tier: _rkTierIndex(cfg, x.rating) }));\n      }\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.766';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.766';\n",
    "\n */\nexport const VERSION = '6.765';\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.722</span> <b>修正手機對戰卡圖長時間未顯示</b><br>卡圖請求卡住時會自動切換備援來源。</summary>\n        <div class=\"log-body\"><p>錦標賽與一般對戰共用卡圖重試。當部分卡圖長時間沒有回應，系統會分批切換圖片來源，無須等待下個回合。</p></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.720</span> <b>錦標賽回放上鎖的判定更準確</b><br>賽程表上標著🔒的回放也可以按，由伺服器確認是否真的是本輪對手的場次；被鎖住或需要登入時會說明原因。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.722</span> <b>修正手機對戰卡圖長時間未顯示</b><br>卡圖請求卡住時會自動切換備援來源。</summary>\n        <div class=\"log-body\"><p>錦標賽與一般對戰共用卡圖重試。當部分卡圖長時間沒有回應，系統會分批切換圖片來源，無須等待下個回合。</p></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.720</span> <b>錦標賽回放上鎖的判定更準確</b><br>賽程表上標著🔒的回放也可以按，由伺服器確認是否真的是本輪對手的場次；被鎖住或需要登入時會說明原因。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.720</span> <b>錦標賽回放上鎖的判定更準確</b><br>賽程表上標著🔒的回放也可以按，由伺服器確認是否真的是本輪對手的場次；被鎖住或需要登入時會說明原因。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.751\"><ul><li>積分賽找到對手時，雙方都接受後才會顯示對手的名稱。</li><li>開始配對時若上一場積分賽還沒結束，會出現「回到那一場對戰」按鈕，可以繼續打完或投降結束。</li><li>贏得擲硬幣時選「隨機」，改為重新隨機決定先攻或後攻（以前固定為先攻）。一般對戰、積分賽、錦標賽都相同。</li><li>積分賽開啟計時時，對手連續 3 個回合都沒有操作、由系統代為結束，會出現宣告對手棄權獲勝的按鈕。</li><li>配對成功但沒有開打就離開房間時，很快就可以重新配對，不必再等很久。</li><li>首頁加上積分賽入口；更新版本每一頁都能按：網頁版在最上方標題列的版本號旁邊，手機在右下角的帳號選單。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.750\"><ul><li>用信箱註冊、再綁定 Google 的帳號（兩邊信箱不同也可以），現在能參加積分賽。</li><li>編輯牌組、看卡牌或積分賽時都能直接改名片，關閉後留在原本的頁面。</li><li>積分賽頁的「我的積分」改為顯示自己的名片頭像。</li><li>積分賽排行榜不再顯示勝敗場數，保留名次、玩家、階級與積分；自己的勝敗場數仍可在「我的積分」查看。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.751\"><ul><li>積分賽找到對手時，雙方都接受後才會顯示對手的名稱。</li><li>開始配對時若上一場積分賽還沒結束，會出現「回到那一場對戰」按鈕，可以繼續打完或投降結束。</li><li>贏得擲硬幣時選「隨機」，改為重新隨機決定先攻或後攻（以前固定為先攻）。一般對戰、積分賽、錦標賽都相同。</li><li>積分賽開啟計時時，對手連續 3 個回合都沒有操作、由系統代為結束，會出現宣告對手棄權獲勝的按鈕。</li><li>配對成功但沒有開打就離開房間時，很快就可以重新配對，不必再等很久。</li><li>首頁加上積分賽入口；更新版本每一頁都能按：網頁版在最上方標題列的版本號旁邊，手機在右下角的帳號選單。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.750\"><ul><li>用信箱註冊、再綁定 Google 的帳號（兩邊信箱不同也可以），現在能參加積分賽。</li><li>編輯牌組、看卡牌或積分賽時都能直接改名片，關閉後留在原本的頁面。</li><li>積分賽頁的「我的積分」改為顯示自己的名片頭像。</li><li>積分賽排行榜不再顯示勝敗場數，保留名次、玩家、階級與積分；自己的勝敗場數仍可在「我的積分」查看。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.750\"><ul><li>用信箱註冊、再綁定 Google 的帳號（兩邊信箱不同也可以），現在能參加積分賽。</li><li>編輯牌組、看卡牌或積分賽時都能直接改名片，關閉後留在原本的頁面。</li><li>積分賽頁的「我的積分」改為顯示自己的名片頭像。</li><li>積分賽排行榜不再顯示勝敗場數，保留名次、玩家、階級與積分；自己的勝敗場數仍可在「我的積分」查看。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.723\">名片未設定暱稱時，會依序採用可公開的賽事報名暱稱、帳號顯示名稱，或顯示為「玩家」。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.723\">名片未設定暱稱時，會依序採用可公開的賽事報名暱稱、帳號顯示名稱，或顯示為「玩家」。</div>\n<div class=\"log-body\" data-ver=\"v6.722\"><p>錦標賽與一般對戰共用卡圖重試。當部分卡圖長時間沒有回應，系統會分批切換圖片來源，無須等待下個回合。</p></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.766</span> <b>積分賽加減分調整：打再多場，每場的加減都一樣</b><br></summary>\n        <div class=\"log-body\">完成定級後，每場加減分改用同一個標準，不會再因為打的場數多而越加越少。贏同分的對手加 30 分，輸了扣 30 分。分差的影響也降低了，高分玩家贏低分玩家不會再只加幾分。定級賽維持原本的大幅加減。只影響之後的對局，已經打完的不重算。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.765</span> <b>積分賽準備加入「太久沒打會扣分」的規則</b><br></summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.766</span> <b>積分賽加減分調整：打再多場，每場的加減都一樣</b><br></summary>\n        <div class=\"log-body\">完成定級後，每場加減分改用同一個標準，不會再因為打的場數多而越加越少。贏同分的對手加 30 分，輸了扣 30 分。分差的影響也降低了，高分玩家贏低分玩家不會再只加幾分。定級賽維持原本的大幅加減。只影響之後的對局，已經打完的不重算。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.765</span> <b>積分賽準備加入「太久沒打會扣分」的規則</b><br></summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.765</span> <b>積分賽準備加入「太久沒打會扣分」的規則</b><br></summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.751\">\n        <summary><span class=\"ver-badge\">v6.751</span> <b>積分賽配對改進，先後攻「隨機」改為真正隨機</b><br>積分賽在雙方接受前不顯示對手名稱；上一場還沒結束時可以直接回到對戰。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.751</span> <b>積分賽配對改進，先後攻「隨機」改為真正隨機</b><br>積分賽在雙方接受前不顯示對手名稱；上一場還沒結束時可以直接回到對戰。</summary>\n        <div class=\"log-body\"><ul><li>積分賽找到對手時，雙方都接受後才會顯示對手的名稱。</li><li>開始配對時若上一場積分賽還沒結束，會出現「回到那一場對戰」按鈕，可以繼續打完或投降結束。</li><li>贏得擲硬幣時選「隨機」，改為重新隨機決定先攻或後攻（以前固定為先攻）。一般對戰、積分賽、錦標賽都相同。</li><li>積分賽開啟計時時，對手連續 3 個回合都沒有操作、由系統代為結束，會出現宣告對手棄權獲勝的按鈕。</li><li>配對成功但沒有開打就離開房間時，很快就可以重新配對，不必再等很久。</li><li>首頁加上積分賽入口；更新版本每一頁都能按：網頁版在最上方標題列的版本號旁邊，手機在右下角的帳號選單。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.722\">\n        <summary><span class=\"ver-badge\">v6.722</span> <b>修正手機對戰卡圖長時間未顯示</b><br>卡圖請求卡住時會自動切換備援來源。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.766\n",
  "pairs": [
   [
    "6.766\n",
    "6.765\n"
   ]
  ]
 }
};

export function revertV6766IfPresent(path, source) {
  const edit = V6766_EDITS[path];
  let text = revertV6767IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6766 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
