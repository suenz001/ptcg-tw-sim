// v6.787 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.786）。
//   歷史守衛的還原鏈由新到舊：revert-v6786 先呼叫本檔，把 v6.787 的改動退回 v6.786。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6788IfPresent } from './revert-v6788-fx-impact.mjs';

export const V6787_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.787';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
  "pairs": [
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.787';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.786';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "src/lib/battle-fx/MoveFx.svelte": {
  "marker": "\n  import { cardThumb } from '$lib/cards/thumb';\n  import { frameAt, fxSheet, moveFxScale, moveFxTiming, type MoveFxPlan, type MoveFxSide } from './play';\n  import type { FxItem } from './manifest';\n\n",
  "pairs": [
   [
    "\n  import { cardThumb } from '$lib/cards/thumb';\n  import { frameAt, fxSheet, moveFxScale, moveFxTiming, type MoveFxPlan, type MoveFxSide } from './play';\n  import type { FxItem } from './manifest';\n\n",
    "\n  import { cardThumb } from '$lib/cards/thumb';\n  import { frameAt, fxSheet, moveFxTiming, type MoveFxPlan, type MoveFxSide } from './play';\n\n"
   ],
   [
    "\n  }\n  /** 腳底對齊同一條地面線，再以腳底為中心照身高縮放 */\n  const place = (me: FxItem, other: FxItem | null | undefined) => `transform-origin:50% ${(me.anchor[1] / me.h) * 100}%;transform:translateY(${(1 - me.anchor[1] / me.h) * 100}%) scale(${moveFxScale(me, other).toFixed(3)})`;\n  const attLeft = $derived(plan?.seat === mySeat);\n",
    "\n  }\n  const attLeft = $derived(plan?.seat === mySeat);\n"
   ],
   [
    "\n    <span class=\"stage\" class:rev={!attLeft}>\n      <span class=\"side\"><canvas bind:this={attC} width={plan.attacker.item.w} height={plan.attacker.item.h} style={place(plan.attacker.item, def && plan.defender?.item)}></canvas></span>\n      <span class=\"side\" class:struck={struck && !def} class:gone>\n        {#if def && plan.defender?.item}<canvas bind:this={defC} width={plan.defender.item.w} height={plan.defender.item.h} style={place(plan.defender.item, plan.attacker.item)}></canvas>\n        {:else if plan.defender}<img src={cardThumb(imageOf(plan.defender.cardId))} use:retryImg={imageOf(plan.defender.cardId)} alt=\"\" />{/if}\n",
    "\n    <span class=\"stage\" class:rev={!attLeft}>\n      <span class=\"side\"><canvas bind:this={attC} width={plan.attacker.item.w} height={plan.attacker.item.h} style=\"transform:translateY({(1 - plan.attacker.item.anchor[1] / plan.attacker.item.h) * 100}%)\"></canvas></span>\n      <span class=\"side\" class:struck={struck && !def} class:gone>\n        {#if def && plan.defender?.item}<canvas bind:this={defC} width={plan.defender.item.w} height={plan.defender.item.h} style=\"transform:translateY({(1 - plan.defender.item.anchor[1] / plan.defender.item.h) * 100}%)\"></canvas>\n        {:else if plan.defender}<img src={cardThumb(imageOf(plan.defender.cardId))} use:retryImg={imageOf(plan.defender.cardId)} alt=\"\" />{/if}\n"
   ],
   [
    "\n<style>\n  .move-fx { position: fixed; inset: 0; overflow: hidden; z-index: 9700; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1.2rem; padding: 0; border: 0; cursor: pointer; color: #fff; font: inherit; background: radial-gradient(circle at 50% 50%, rgba(0, 0, 0, .55), rgba(0, 0, 0, .88)); -webkit-tap-highlight-color: transparent; }\n  .move-fx:focus { outline: none; }\n",
    "\n<style>\n  .move-fx { position: fixed; inset: 0; z-index: 9700; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1.2rem; padding: 0; border: 0; cursor: pointer; color: #fff; font: inherit; background: radial-gradient(circle at 50% 50%, rgba(0, 0, 0, .55), rgba(0, 0, 0, .88)); -webkit-tap-highlight-color: transparent; }\n  .move-fx:focus { outline: none; }\n"
   ]
  ]
 },
 "src/lib/battle-fx/manifest.ts": {
  "marker": "\n  key: string; name: string; cards: string[]; rev: number; /** 圖片指紋（上傳工具算的）：圖一換就不同 */ sig: string; w: number; h: number; anchor: [number, number]; facing: 'left' | 'right'; note: string;\n  /** 官方身高（公尺）與身體在圖裡的 px（上傳工具量的）；沒有就照原圖大小 */ height: number | null; body: number | null;\n  actions: FxAction[]; errors: string[];\n",
  "pairs": [
   [
    "\n  key: string; name: string; cards: string[]; rev: number; /** 圖片指紋（上傳工具算的）：圖一換就不同 */ sig: string; w: number; h: number; anchor: [number, number]; facing: 'left' | 'right'; note: string;\n  /** 官方身高（公尺）與身體在圖裡的 px（上傳工具量的）；沒有就照原圖大小 */ height: number | null; body: number | null;\n  actions: FxAction[]; errors: string[];\n",
    "\n  key: string; name: string; cards: string[]; rev: number; /** 圖片指紋（上傳工具算的）：圖一換就不同 */ sig: string; w: number; h: number; anchor: [number, number]; facing: 'left' | 'right'; note: string;\n  actions: FxAction[]; errors: string[];\n"
   ],
   [
    "\n    const d = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, errors: string[] = [];\n    if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(key)) { items.push({ key: `${items.length + 1}#${key.slice(0, 40)}`, name: '', cards: [], rev: 0, sig: '', w: 0, h: 0, anchor: [0, 0], facing: 'right', note: '', height: null, body: null, actions: [], errors: ['代號只能用小寫英文、數字、-'] }); continue; }\n    const name = str(d.name, 40); if (!name) errors.push('沒有 name');\n",
    "\n    const d = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, errors: string[] = [];\n    if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(key)) { items.push({ key: `${items.length + 1}#${key.slice(0, 40)}`, name: '', cards: [], rev: 0, sig: '', w: 0, h: 0, anchor: [0, 0], facing: 'right', note: '', actions: [], errors: ['代號只能用小寫英文、數字、-'] }); continue; }\n    const name = str(d.name, 40); if (!name) errors.push('沒有 name');\n"
   ],
   [
    "\n    if (!actions.some((a) => a.name === 'attack')) errors.push('沒有 attack 動作'); if (!actions.some((a) => a.name === 'hurt')) errors.push('沒有 hurt 動作');\n    const height = typeof d.height === 'number' && d.height >= 0.1 && d.height <= 100 ? d.height : null, body = int(d.body, 8, FX_MAX_CELL);\n    items.push({ key, name, cards, rev, sig, w, h, anchor: [ax ?? 0, ay ?? 0], facing, note: str(d.note, 300), height, body, actions, errors });\n  }\n",
    "\n    if (!actions.some((a) => a.name === 'attack')) errors.push('沒有 attack 動作'); if (!actions.some((a) => a.name === 'hurt')) errors.push('沒有 hurt 動作');\n    items.push({ key, name, cards, rev, sig, w, h, anchor: [ax ?? 0, ay ?? 0], facing, note: str(d.note, 300), actions, errors });\n  }\n"
   ]
  ]
 },
 "src/lib/battle-fx/play.ts": {
  "marker": "\n  return next.players[i].active?.iid !== me.iid;\n}\n\n/**\n * ⭐v6.787 大小照官方身高（站長 2027-01-01）：兩隻照實際身高比例，大的那隻身體約佔一格的 72%。\n *   差太多時小的至少有大的 35%（來悲粗茶 0.2m 對超級烈空坐 10.8m，照實際倍率會看不見）。對手用卡圖時，跟 1.7m 比。\n */\nexport const FX_BODY = 0.72, FX_MIN_RATIO = 0.35, FX_CARD_HEIGHT = 1.7, FX_MAX_SCALE = 1.7;\nexport function moveFxScale(me: Pick<FxItem, 'height' | 'body' | 'h'>, other: Pick<FxItem, 'height'> | null | undefined): number {\n  if (!me.height || !me.body) return 1;\n  const ratio = Math.max(FX_MIN_RATIO, Math.min(1, me.height / (other?.height ?? FX_CARD_HEIGHT)));\n  return Math.min(FX_MAX_SCALE, (FX_BODY * me.h * ratio) / me.body);\n}\n",
  "pairs": [
   [
    "\n  return next.players[i].active?.iid !== me.iid;\n}\n\n/**\n * ⭐v6.787 大小照官方身高（站長 2027-01-01）：兩隻照實際身高比例，大的那隻身體約佔一格的 72%。\n *   差太多時小的至少有大的 35%（來悲粗茶 0.2m 對超級烈空坐 10.8m，照實際倍率會看不見）。對手用卡圖時，跟 1.7m 比。\n */\nexport const FX_BODY = 0.72, FX_MIN_RATIO = 0.35, FX_CARD_HEIGHT = 1.7, FX_MAX_SCALE = 1.7;\nexport function moveFxScale(me: Pick<FxItem, 'height' | 'body' | 'h'>, other: Pick<FxItem, 'height'> | null | undefined): number {\n  if (!me.height || !me.body) return 1;\n  const ratio = Math.max(FX_MIN_RATIO, Math.min(1, me.height / (other?.height ?? FX_CARD_HEIGHT)));\n  return Math.min(FX_MAX_SCALE, (FX_BODY * me.h * ratio) / me.body);\n}\n",
    "\n  return next.players[i].active?.iid !== me.iid;\n}\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.787';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.787';\n",
    "\n */\nexport const VERSION = '6.786';\n"
   ]
  ]
 },
 "src/routes/[page=animations]/+page.svelte": {
  "marker": "\n            </div>\n            <p class=\"names\">用在：{sel.cards.join('、')}</p><p class=\"names\">官方身高：{sel.height ? `${sel.height} m（對戰時自動照身高縮放，這裡是原圖大小）` : '沒有填'}</p>{#if sel.note}<p class=\"names\">小秘書備註：{sel.note}</p>{/if}\n            <label>要重畫的原因<textarea bind:value={note} oninput={() => { noteTouched = true; }} rows=\"2\" maxlength=\"300\"></textarea></label>{#if lastNote}<p class=\"names\">上次要求重畫的原因：{lastNote}</p>{/if}\n",
  "pairs": [
   [
    "\n            </div>\n            <p class=\"names\">用在：{sel.cards.join('、')}</p><p class=\"names\">官方身高：{sel.height ? `${sel.height} m（對戰時自動照身高縮放，這裡是原圖大小）` : '沒有填'}</p>{#if sel.note}<p class=\"names\">小秘書備註：{sel.note}</p>{/if}\n            <label>要重畫的原因<textarea bind:value={note} oninput={() => { noteTouched = true; }} rows=\"2\" maxlength=\"300\"></textarea></label>{#if lastNote}<p class=\"names\">上次要求重畫的原因：{lastNote}</p>{/if}\n",
    "\n            </div>\n            <p class=\"names\">用在：{sel.cards.join('、')}</p>{#if sel.note}<p class=\"names\">小秘書備註：{sel.note}</p>{/if}\n            <label>要重畫的原因<textarea bind:value={note} oninput={() => { noteTouched = true; }} rows=\"2\" maxlength=\"300\"></textarea></label>{#if lastNote}<p class=\"names\">上次要求重畫的原因：{lastNote}</p>{/if}\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.747</span> <b>積分賽頁直接配對、最近對戰可看回放</b><br>積分賽分頁直接選牌組、開始配對，雙方都接受後才進入對戰畫面。</summary>\n        <div class=\"log-body\"><ul><li>配對、搜尋中、接受或拒絕對手都在積分賽分頁完成，等待時可以繼續看排行榜；離開積分賽對戰後回到積分賽分頁。</li><li>最近 20 場：這台裝置瀏覽器有存回放的場次，會出現「▶ 回放」按鈕。</li><li>手機版配對卡片與按鈕依小螢幕重新排列。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.746</span> <b>錦標賽名次可獲得積分賽積分</b><br>網站賽打進四強、社群賽奪冠，可獲得積分賽積分（實際分數以積分賽頁公布為準）。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.747</span> <b>積分賽頁直接配對、最近對戰可看回放</b><br>積分賽分頁直接選牌組、開始配對，雙方都接受後才進入對戰畫面。</summary>\n        <div class=\"log-body\"><ul><li>配對、搜尋中、接受或拒絕對手都在積分賽分頁完成，等待時可以繼續看排行榜；離開積分賽對戰後回到積分賽分頁。</li><li>最近 20 場：這台裝置瀏覽器有存回放的場次，會出現「▶ 回放」按鈕。</li><li>手機版配對卡片與按鈕依小螢幕重新排列。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.746</span> <b>錦標賽名次可獲得積分賽積分</b><br>網站賽打進四強、社群賽奪冠，可獲得積分賽積分（實際分數以積分賽頁公布為準）。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.746</span> <b>錦標賽名次可獲得積分賽積分</b><br>網站賽打進四強、社群賽奪冠，可獲得積分賽積分（實際分數以積分賽頁公布為準）。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.774\">好友名單可以直接加入好友的房間、觀戰好友的對戰（私密房與錦標賽也可以），或邀請好友對戰。房間裡和對戰中（⚙️ 設定）都能邀請好友觀戰。邀請 3 分鐘內有效；對方在線上大廳、錦標賽頁、和 AI 對戰時都會收到，有開通知的話網站沒開也會收到。通知設定多一個「好友邀請對戰」開關。房間的觀戰位只列出有人的位子。</div>\n<div class=\"log-body\" data-ver=\"v6.773\">單卡頁可以直接點到同名卡、進化前後的卡，以及同卡包的前後張；新增卡包目錄頁。對戰聊天室與背景中的錦標賽分頁減少連線次數。熱門牌組場數太少時不顯示勝率。</div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.774\">好友名單可以直接加入好友的房間、觀戰好友的對戰（私密房與錦標賽也可以），或邀請好友對戰。房間裡和對戰中（⚙️ 設定）都能邀請好友觀戰。邀請 3 分鐘內有效；對方在線上大廳、錦標賽頁、和 AI 對戰時都會收到，有開通知的話網站沒開也會收到。通知設定多一個「好友邀請對戰」開關。房間的觀戰位只列出有人的位子。</div>\n<div class=\"log-body\" data-ver=\"v6.773\">單卡頁可以直接點到同名卡、進化前後的卡，以及同卡包的前後張；新增卡包目錄頁。對戰聊天室與背景中的錦標賽分頁減少連線次數。熱門牌組場數太少時不顯示勝率。</div>\n",
    "<div class=\"log-body\" data-ver=\"v6.773\">單卡頁可以直接點到同名卡、進化前後的卡，以及同卡包的前後張；新增卡包目錄頁。對戰聊天室與背景中的錦標賽分頁減少連線次數。熱門牌組場數太少時不顯示勝率。</div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.748\"><ul><li>新賽季開始後調整外框規則，會依最新規則檢查，不會誤收仍可使用的外框。</li><li>啟用個人計時的對局：雙方同時需要操作時，其中一方卡住不會影響另一方自動收尾。</li><li>伺服器忙碌時，積分賽頁面恢復得更平穩。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.748\"><ul><li>新賽季開始後調整外框規則，會依最新規則檢查，不會誤收仍可使用的外框。</li><li>啟用個人計時的對局：雙方同時需要操作時，其中一方卡住不會影響另一方自動收尾。</li><li>伺服器忙碌時，積分賽頁面恢復得更平穩。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.747\"><ul><li>配對、搜尋中、接受或拒絕對手都在積分賽分頁完成，等待時可以繼續看排行榜；離開積分賽對戰後回到積分賽分頁。</li><li>最近 20 場：這台裝置瀏覽器有存回放的場次，會出現「▶ 回放」按鈕。</li><li>手機版配對卡片與按鈕依小螢幕重新排列。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.787</span> <b>招式動畫的寶可夢大小改照官方身高</b><br></summary>\n        <div class=\"log-body\">和 AI 對戰時，招式動畫裡兩隻寶可夢的大小改成照官方身高比例。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.786</span> <b>AI 對戰可以播放招式動畫（測試中）</b><br></summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.787</span> <b>招式動畫的寶可夢大小改照官方身高</b><br></summary>\n        <div class=\"log-body\">和 AI 對戰時，招式動畫裡兩隻寶可夢的大小改成照官方身高比例。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.786</span> <b>AI 對戰可以播放招式動畫（測試中）</b><br></summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.786</span> <b>AI 對戰可以播放招式動畫（測試中）</b><br></summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.774\">\n        <summary><span class=\"ver-badge\">v6.774</span> <b>好友可以直接觀戰、邀請對戰與邀請觀戰</b><br></summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.774</span> <b>好友可以直接觀戰、邀請對戰與邀請觀戰</b><br></summary>\n        <div class=\"log-body\">好友名單可以直接加入好友的房間、觀戰好友的對戰（私密房與錦標賽也可以），或邀請好友對戰。房間裡和對戰中（⚙️ 設定）都能邀請好友觀戰。邀請 3 分鐘內有效；對方在線上大廳、錦標賽頁、和 AI 對戰時都會收到，有開通知的話網站沒開也會收到。通知設定多一個「好友邀請對戰」開關。房間的觀戰位只列出有人的位子。</div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.747\">\n        <summary><span class=\"ver-badge\">v6.747</span> <b>積分賽頁直接配對、最近對戰可看回放</b><br>積分賽分頁直接選牌組、開始配對，雙方都接受後才進入對戰畫面。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.787\n",
  "pairs": [
   [
    "6.787\n",
    "6.786\n"
   ]
  ]
 }
};

export function revertV6787IfPresent(path, source) {
  const edit = V6787_EDITS[path];
  let text = revertV6788IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6787 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
