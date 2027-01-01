// v6.783 還原表：按 v6.782 的 Git blob 逐段比對，還原後逐字驗證。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6784IfPresent } from './revert-v6784-coin-fx.mjs';

export const V6783_EDITS = {
 "src/lib/profile/profile-api.ts": {
  "marker": " *       y ∈ [0.5 / (zoom * H/W), 1 - 0.5 / (zoom * H/W)]。\n */\nimport { get } from 'svelte/store';\nimport { accountCache, dropOldLobbyName, oldLobbyName } from '$lib/account/account-store';\nimport type { Card } from '$lib/cards/types';\nimport { loadIndex, loadSet, loadAllSets, loadCardSetMap } from '$lib/cards/pool';\n",
  "pairs": [
   [
    " *       y ∈ [0.5 / (zoom * H/W), 1 - 0.5 / (zoom * H/W)]。\n */\nimport { get } from 'svelte/store';\nimport { accountCache, dropOldLobbyName, oldLobbyName } from '$lib/account/account-store';\nimport type { Card } from '$lib/cards/types';\nimport { loadIndex, loadSet, loadAllSets, loadCardSetMap } from '$lib/cards/pool';\n",
    " *       y ∈ [0.5 / (zoom * H/W), 1 - 0.5 / (zoom * H/W)]。\n */\nimport { dropOldLobbyName, oldLobbyName } from '$lib/account/account-store';\nimport type { Card } from '$lib/cards/types';\nimport { loadIndex, loadSet, loadAllSets, loadCardSetMap } from '$lib/cards/pool';\n"
   ],
   [
    "  if (refresh) params.set('refresh', '1');\n  if (includePostEngagement) params.set('postEngagement', '1');\n  const initial = get(accountCache);\n  const before = initial?.uid === ctx.uid ? initial.nick : '';\n  const ln = oldLobbyName(ctx.uid);   // ⭐v6.778 沒設過名稱的人：大廳用過的名稱帶過去一次，由伺服器決定用不用\n  if (ln) params.set('ln', ln);\n",
    "  if (refresh) params.set('refresh', '1');\n  if (includePostEngagement) params.set('postEngagement', '1');\n  const ln = oldLobbyName(ctx.uid);   // ⭐v6.778 沒設過名稱的人：大廳用過的名稱帶過去一次，由伺服器決定用不用\n  if (ln) params.set('ln', ln);\n"
   ],
   [
    "  if (!res.ok) return res;\n  const p = res.data.profile;\n  // 名片讀取可能比儲存晚回來，也可能在另一個分頁改名。只接受同一帳號仍有效的結果。\n  const current = get(accountCache);\n  const stale = current?.uid === ctx.uid && current.named && current.nick !== before &&\n    current.nick !== (p.nick || p.defaultNick);\n  if (ln && p.nick) dropOldLobbyName();\n  return {\n    ok: true as const,\n    stale,\n    data: {\n      ...p,\n",
    "  if (!res.ok) return res;\n  const p = res.data.profile;\n  if (ln && p.nick) dropOldLobbyName();\n  return {\n    ok: true as const,\n    data: {\n      ...p,\n"
   ]
  ]
 },
 "src/lib/profile/PlayerProfileEditor.svelte": {
  "marker": "  import { retryImg } from '$lib/img-retry';\n  import { loadDecks } from '$lib/decks/storage';\n  import { get } from 'svelte/store';\n  import { accountCache, writeAccountCache } from '$lib/account/account-store';\n  import { cacheMyProfile } from './my-profile-cache';\n  import AvatarCircle from './AvatarCircle.svelte';\n  import PlayerProfileModal from './PlayerProfileModal.svelte';\n",
  "pairs": [
   [
    "  import { retryImg } from '$lib/img-retry';\n  import { loadDecks } from '$lib/decks/storage';\n  import { get } from 'svelte/store';\n  import { accountCache, writeAccountCache } from '$lib/account/account-store';\n  import { cacheMyProfile } from './my-profile-cache';\n  import AvatarCircle from './AvatarCircle.svelte';\n  import PlayerProfileModal from './PlayerProfileModal.svelte';\n",
    "  import { retryImg } from '$lib/img-retry';\n  import { loadDecks } from '$lib/decks/storage';\n  import AvatarCircle from './AvatarCircle.svelte';\n  import PlayerProfileModal from './PlayerProfileModal.svelte';\n"
   ],
   [
    "        return;\n      }\n      if (res.stale) {\n        loadErr = '暱稱已更新，請重新開啟名片。';\n        return;\n      }\n      const p = res.data;\n      serverProfile = p;\n",
    "        return;\n      }\n      const p = res.data;\n      serverProfile = p;\n"
   ],
   [
    "        showCommunityCrowns,\n      });\n      // 名片已寫入伺服器，即使面板已關閉，也要讓同一帳號的下一場用新名。\n      const current = get(accountCache);\n      if (!active) {\n        if (res.ok && current?.uid === ctx.uid && !current.anon) cacheMyProfile(ctx.uid, res.data);\n        return;\n      }\n      if (!res.ok) {\n        saveMsg = res.message;\n",
    "        showCommunityCrowns,\n      });\n      if (!active) return;\n      if (!res.ok) {\n        saveMsg = res.message;\n"
   ],
   [
    "      saveOk = true;\n      saveMsg = '✅ 已儲存個人名片';\n      // 名片已儲存，先同步暱稱。關閉面板或外框儲存失敗也不影響改名。\n      onsaved?.(p);\n      // ⭐v6.743 外框選擇有變才送（每人 2 秒 1 次）；送失敗不影響名片本身已儲存\n      if (rkReady) {\n",
    "      saveOk = true;\n      saveMsg = '✅ 已儲存個人名片';\n      // ⭐v6.743 外框選擇有變才送（每人 2 秒 1 次）；送失敗不影響名片本身已儲存\n      if (rkReady) {\n"
   ],
   [
    "          rkSaved = r.saved; rkAdmin = r.res.adminFrame;\n          serverProfile = { ...p, avatarFrame: clampAvatarFrame(r.res.avatarFrame) };\n          // 外框回應可能晚於另一個分頁的改名，只更新外框。\n          const latest = get(accountCache);\n          if (latest?.uid === ctx.uid && !latest.anon) {\n            writeAccountCache({ uid: ctx.uid, frame: serverProfile.avatarFrame });\n          }\n        } else if (r.sent) {\n          saveOk = false;\n",
    "          rkSaved = r.saved; rkAdmin = r.res.adminFrame;\n          serverProfile = { ...p, avatarFrame: clampAvatarFrame(r.res.avatarFrame) };\n        } else if (r.sent) {\n          saveOk = false;\n"
   ],
   [
    "        }\n      }\n    } finally {\n      saving = false;\n",
    "        }\n      }\n      onsaved?.(serverProfile ?? p);\n    } finally {\n      saving = false;\n"
   ]
  ]
 },
 "src/lib/profile/my-profile-cache.ts": {
  "marker": "  const r = await fetchMyProfile(ctx);\n  // 讀取期間換了帳號或登出 ⇒ 不寫（不可把舊帳號寫回來）；期間剛存好新名片 ⇒ 也不寫（不可用舊資料蓋回去）\n  if (r.ok && !r.stale && !has() && (await friendsCtxFromAuth())?.uid === uid && !has()) cacheMyProfile(uid, r.data);\n}\n",
  "pairs": [
   [
    "  const r = await fetchMyProfile(ctx);\n  // 讀取期間換了帳號或登出 ⇒ 不寫（不可把舊帳號寫回來）；期間剛存好新名片 ⇒ 也不寫（不可用舊資料蓋回去）\n  if (r.ok && !r.stale && !has() && (await friendsCtxFromAuth())?.uid === uid && !has()) cacheMyProfile(uid, r.data);\n}\n",
    "  const r = await fetchMyProfile(ctx);\n  // 讀取期間換了帳號或登出 ⇒ 不寫（不可把舊帳號寫回來）；期間剛存好新名片 ⇒ 也不寫（不可用舊資料蓋回去）\n  if (r.ok && !has() && (await friendsCtxFromAuth())?.uid === uid) cacheMyProfile(uid, r.data);\n}\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "  import KbdShortcutsSetting from '$lib/game/KbdShortcutsSetting.svelte';\n  import PageHeader from '$lib/ui/PageHeader.svelte';   // ⭐v6.507 全站頁首統一\n  import { registerAccountPage, accountPanel, accountCache, writeAccountCache, readAccountCache, playerNameOf } from '$lib/account/account-store';\n  import { createDmOpener } from '$lib/friends/dm-opener';   // ⭐v6.734 私聊動態載入競態   // ⭐v6.733 帳號列搬到全站帳號區塊\n  import { goto } from '$app/navigation';   // v6.284 修：initNotifyNav 的回呼一直呼叫 goto 卻沒 import（ReferenceError 被 try/catch 吞掉 ⇒ 通知點擊導頁靜默失效）\n",
  "pairs": [
   [
    "  import KbdShortcutsSetting from '$lib/game/KbdShortcutsSetting.svelte';\n  import PageHeader from '$lib/ui/PageHeader.svelte';   // ⭐v6.507 全站頁首統一\n  import { registerAccountPage, accountPanel, accountCache, writeAccountCache, readAccountCache, playerNameOf } from '$lib/account/account-store';\n  import { createDmOpener } from '$lib/friends/dm-opener';   // ⭐v6.734 私聊動態載入競態   // ⭐v6.733 帳號列搬到全站帳號區塊\n  import { goto } from '$app/navigation';   // v6.284 修：initNotifyNav 的回呼一直呼叫 goto 卻沒 import（ReferenceError 被 try/catch 吞掉 ⇒ 通知點擊導頁靜默失效）\n",
    "  import KbdShortcutsSetting from '$lib/game/KbdShortcutsSetting.svelte';\n  import PageHeader from '$lib/ui/PageHeader.svelte';   // ⭐v6.507 全站頁首統一\n  import { registerAccountPage, accountPanel, writeAccountCache, readAccountCache, playerNameOf } from '$lib/account/account-store';\n  import { createDmOpener } from '$lib/friends/dm-opener';   // ⭐v6.734 私聊動態載入競態   // ⭐v6.733 帳號列搬到全站帳號區塊\n  import { goto } from '$app/navigation';   // v6.284 修：initNotifyNav 的回呼一直呼叫 goto 卻沒 import（ReferenceError 被 try/catch 吞掉 ⇒ 通知點擊導頁靜默失效）\n"
   ],
   [
    "  import {\n    fetchMyProfile,\n    clampAvatarFrame,\n    fetchProfileBatch,\n    buildSelfProfilePreview,\n",
    "  import {\n    fetchMyProfile,\n    fetchProfileBatch,\n    buildSelfProfilePreview,\n"
   ],
   [
    "      if (firebaseUser?.uid !== bootUid) return;\n      if (r.ok) {\n        // 邀請收件碼只跟帳號有關，改名期間仍可使用。\n        if (!r.stale) syncMyProfileNick(r.data);\n        // ⭐v6.726 好友邀請進房的收件碼：伺服器用秘密算好發給本人（client 不自己算，別人也算不出來）\n        myRoomInviteKey = typeof r.data.roomInviteKey === 'string' ? r.data.roomInviteKey : null;\n",
    "      if (firebaseUser?.uid !== bootUid) return;\n      if (r.ok) {\n        syncMyProfileNick(r.data);\n        // ⭐v6.726 好友邀請進房的收件碼：伺服器用秘密算好發給本人（client 不自己算，別人也算不出來）\n        myRoomInviteKey = typeof r.data.roomInviteKey === 'string' ? r.data.roomInviteKey : null;\n"
   ],
   [
    "  let myDeckId    = $state('');           // 在房間內選牌組用\n  // 訪客當場綁定 Google 時 onAuthStateChanged 不一定會再叫一次 ⇒ 看登入狀態，變成會員就收掉訪客名稱\n  // 同帳號在另一個分頁改名時，沿用既有的本機同步，不再查名片。\n  $effect(() => {\n    const c = $accountCache;\n    if (firebaseUser && !isAnonymous && c?.uid === firebaseUser.uid && !c.anon && c.nick) {\n      myName = c.nick;\n      untrack(() => {\n        if (profileSelf) {\n          profileSelf.nick = c.nick;\n          profileSelf.avatarFrame = clampAvatarFrame(c.frame);\n        }\n      });\n    }\n  });\n  $effect(() => { const u = firebaseUser?.uid; if (!u && !authInitializing) untrack(() => useGuestName(true)); else if (u && !isAnonymous) untrack(() => { useGuestName(false); myName = playerNameOf(u); }); });\n  /** 名片還在路上 ⇒ 等它回來再進房、報名（最多 2 秒），免得用到暫時的名稱。 */\n",
    "  let myDeckId    = $state('');           // 在房間內選牌組用\n  // 訪客當場綁定 Google 時 onAuthStateChanged 不一定會再叫一次 ⇒ 看登入狀態，變成會員就收掉訪客名稱\n  $effect(() => { const u = firebaseUser?.uid; if (!u && !authInitializing) untrack(() => useGuestName(true)); else if (u && !isAnonymous) untrack(() => { useGuestName(false); myName = playerNameOf(u); }); });\n  /** 名片還在路上 ⇒ 等它回來再進房、報名（最多 2 秒），免得用到暫時的名稱。 */\n"
   ],
   [
    "  let rkHandoffTimer: ReturnType<typeof setTimeout> | undefined, rkLateCid: string | null = null;\n  /** 積分賽頁排隊用的那一副（已核對過雲端版本）。本機那份可能是舊的、之後的雲端同步也會整份換掉 decks ⇒ 這一輪配對套牌只認這一副。 */\n  let rkHandoffDeck: { gen: number; deck: Deck; name: string } | null = null;\n  /** ⭐v6.755 雙方都接受時人就在對戰頁 ⇒ 原地接手，不必重新載入；正在看回放、觀戰、錦標賽 ⇒ 不接（由管理員整頁換過去）。 */\n  function cmHostHere(h: RankedHandoff): boolean {\n",
    "  let rkHandoffTimer: ReturnType<typeof setTimeout> | undefined, rkLateCid: string | null = null;\n  /** 積分賽頁排隊用的那一副（已核對過雲端版本）。本機那份可能是舊的、之後的雲端同步也會整份換掉 decks ⇒ 這一輪配對套牌只認這一副。 */\n  let rkHandoffDeck: { gen: number; deck: Deck } | null = null;\n  /** ⭐v6.755 雙方都接受時人就在對戰頁 ⇒ 原地接手，不必重新載入；正在看回放、觀戰、錦標賽 ⇒ 不接（由管理員整頁換過去）。 */\n  function cmHostHere(h: RankedHandoff): boolean {\n"
   ],
   [
    "    rkAutoOpened = true;\n    cmEntering = false;\n    cmDeckId = h.deckId; cmFirstPref = h.firstPref; cmKind = h.kind ?? 'ranked'; cmFormKind = cmKind;\n    cmError = ''; cmNotice = '';\n    const gen = ++cmGen;\n    cmFlow = newMatchFlow(h.cid); cmFlowJoined = !!h.cid;   // ⭐v6.752 之後的請求都綁這個帳號；⭐v6.753 流程代號接著積分賽頁那一輪用\n    // 配對沿用排隊時的暱稱，避免舊快照覆蓋大廳名稱。\n    rkHandoffDeck = { gen, deck: h.deck, name: h.name };\n    cmApply(h.view, gen, ++cmReqSeq);\n  }\n",
    "    rkAutoOpened = true;\n    cmEntering = false;\n    myName = h.name; cmDeckId = h.deckId; cmFirstPref = h.firstPref; cmKind = h.kind ?? 'ranked'; cmFormKind = cmKind;\n    cmError = ''; cmNotice = '';\n    const gen = ++cmGen;\n    cmFlow = newMatchFlow(h.cid); cmFlowJoined = !!h.cid;   // ⭐v6.752 之後的請求都綁這個帳號；⭐v6.753 流程代號接著積分賽頁那一輪用\n    rkHandoffDeck = { gen, deck: h.deck };\n    cmApply(h.view, gen, ++cmReqSeq);\n  }\n"
   ],
   [
    "    // ⭐v6.755 對手沒開成房，伺服器讓我回到佇列 ⇒ 交回全站的管理員繼續排（可以離開這一頁），等待時間不變\n    if ((v.state === 'searching' || v.state === 'found') && rkHandoffDeck) {\n      const _m = { uid: firebaseUser?.uid ?? '', deck: rkHandoffDeck.deck, name: rkHandoffDeck.name, firstPref: cmFirstPref }, _k = cmKind, _f = cmFlow;\n      cmGen++; cmClearTimer(); cmPollSlot.drop(); cmHideRoomOverlay(); cmView = null; cmEntering = false; rkOppTier = null;\n      matchHub.adopt(_k, _m, v, _f);\n",
    "    // ⭐v6.755 對手沒開成房，伺服器讓我回到佇列 ⇒ 交回全站的管理員繼續排（可以離開這一頁），等待時間不變\n    if ((v.state === 'searching' || v.state === 'found') && rkHandoffDeck) {\n      const _m = { uid: firebaseUser?.uid ?? '', deck: rkHandoffDeck.deck, name: myName.trim(), firstPref: cmFirstPref }, _k = cmKind, _f = cmFlow;\n      cmGen++; cmClearTimer(); cmPollSlot.drop(); cmHideRoomOverlay(); cmView = null; cmEntering = false; rkOppTier = null;\n      matchHub.adopt(_k, _m, v, _f);\n"
   ],
   [
    "    try {\n      const _oldRooms = myOldRooms.slice();\n      const name = rkHandoffDeck?.gen === gen ? rkHandoffDeck.name : myName.trim();\n      const code = await createRoom(casualMatchRoomName(name, v.opponentNick ?? '', cmKind), name, false, true, { autoMatch: true });\n      if (gen !== cmGen) { leaveRoom(code).catch(() => { /* noop */ }); return; }\n      let seq = ++cmReqSeq;\n",
    "    try {\n      const _oldRooms = myOldRooms.slice();\n      const code = await createRoom(casualMatchRoomName(myName.trim(), v.opponentNick ?? '', cmKind), myName.trim(), false, true, { autoMatch: true });\n      if (gen !== cmGen) { leaveRoom(code).catch(() => { /* noop */ }); return; }\n      let seq = ++cmReqSeq;\n"
   ],
   [
    "      try {\n        const _oldRooms = myOldRooms.slice();\n        const name = rkHandoffDeck?.gen === gen ? rkHandoffDeck.name : myName.trim();\n        const _joined = await joinRoom(code, name);\n        if (gen !== cmGen) { leaveRoom(code).catch(() => { /* noop */ }); return; }\n        // 審查 P3-3：一定要坐在對戰位 P2（座位 1）；被別人搶先坐走 ⇒ 離房並提示（不要變成觀戰）\n",
    "      try {\n        const _oldRooms = myOldRooms.slice();\n        const _joined = await joinRoom(code, myName.trim());\n        if (gen !== cmGen) { leaveRoom(code).catch(() => { /* noop */ }); return; }\n        // 審查 P3-3：一定要坐在對戰位 P2（座位 1）；被別人搶先坐走 ⇒ 離房並提示（不要變成觀戰）\n"
   ]
  ]
 },
 "oracle-admin/admin.html": {
  "marker": "6.783",
  "pairs": [
   [
    "//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.783';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n",
    "//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.782';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "6.783",
  "pairs": [
   [
    " * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.783';\n",
    " * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.782';\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.783",
  "pairs": [
   [
    "6.783\n",
    "6.782\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "v6.783",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.783</span> <b>名片改名後同步更新對戰暱稱</b><br>儲存名片後，已開啟的對戰大廳也會更新暱稱。</summary>\n        <div class=\"log-body\"><p>修正改名後仍顯示訪客名稱的問題。已排隊或已入座的對局沿用當時的名稱，下次配對、進房或報名會使用新暱稱。</p></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.782</span> <b>積分賽投降可看結算，復盤互看由雙方決定</b><br>線上復盤依帳號分開，錦標賽沿用上方先後攻選擇。</summary>\n        <div class=\"log-body\"><p>積分賽投降後可查看結算並保留復盤。一般對戰投降仍直接離開。雙方都開啟公開設定，才能互看手牌、牌庫順序與獎賞卡。設定在「最近的對戰復盤」下方。新復盤依帳號分開保存，舊版未標記帳號的紀錄不會列入。錦標賽報名沿用上方先後攻選項。</p></div>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.782</span> <b>積分賽投降可看結算，復盤互看由雙方決定</b><br>線上復盤依帳號分開，錦標賽沿用上方先後攻選擇。</summary>\n        <div class=\"log-body\"><p>積分賽投降後可查看結算並保留復盤。一般對戰投降仍直接離開。雙方都開啟公開設定，才能互看手牌、牌庫順序與獎賞卡。設定在「最近的對戰復盤」下方。新復盤依帳號分開保存，舊版未標記帳號的紀錄不會列入。錦標賽報名沿用上方先後攻選項。</p></div>\n"
   ],
   [
    "        <div class=\"log-body\">線上大廳沒登入時會自動給訪客名稱。手機對戰上排按鈕更好點，選牌視窗不會因為圖片還沒載入而跳動。卡牌資料庫第一列可以直接搜尋，牌組編輯器的篩選可以收起來，測抽可以看每張卡的起手與獎賞機率。設定裡可以複製對戰紀錄。</div>\n      </details>\n      <details data-ver=\"v6.771\">\n        <summary><span class=\"ver-badge\">v6.771</span> <b>修正約 30 項對戰規則；卡圖載不出來會自動重抓</b><br></summary>\n      </details>\n      <details data-ver=\"v6.770\">\n",
    "        <div class=\"log-body\">線上大廳沒登入時會自動給訪客名稱。手機對戰上排按鈕更好點，選牌視窗不會因為圖片還沒載入而跳動。卡牌資料庫第一列可以直接搜尋，牌組編輯器的篩選可以收起來，測抽可以看每張卡的起手與獎賞機率。設定裡可以複製對戰紀錄。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.771</span> <b>修正約 30 項對戰規則；卡圖載不出來會自動重抓</b><br></summary>\n        <div class=\"log-body\">規則：拿完獎賞卡時雙方都沒有寶可夢，由拿完的一方獲勝；招式的「選擇最多 N 張」可以選 0 張；自己的招式打到自己的寶可夢會計算弱點、減傷和太晶；對手備戰只剩不受影響的寶可夢時，老大的指令仍可使用；牌庫沒有牌時，不能用抽牌或找牌的特性。卡圖或匯出牌組圖片抓不到圖時，會自動再抓。</div>\n      </details>\n      <details data-ver=\"v6.770\">\n"
   ],
   [
    "        <summary><span class=\"ver-badge\">v6.745</span> <b>積分賽新增個人總時間</b><br>積分賽可啟用每人每場的總時間：額度用完後每半回合 30 秒，時間到由電腦自動結束回合（規則與錦標賽相同）。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n        📚 這裡顯示<b>最近的更新內容</b>。更早的紀錄完整保留在 →\n",
    "        <summary><span class=\"ver-badge\">v6.745</span> <b>積分賽新增個人總時間</b><br>積分賽可啟用每人每場的總時間：額度用完後每半回合 30 秒，時間到由電腦自動結束回合（規則與錦標賽相同）。</summary>\n      </details>\n      <details data-ver=\"v6.744\">\n        <summary><span class=\"ver-badge\">v6.744</span> <b>積分賽頁面修正：排行榜、最近 20 場與手機版面</b><br>修正排行榜在部分情況下漏列玩家、最近 20 場被未開打的配對擠掉，以及手機上長暱稱把排行榜撐寬的問題。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n        📚 這裡顯示<b>最近的更新內容</b>。更早的紀錄完整保留在 →\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.744</span> <b>積分賽頁面修正：排行榜、最近 20 場與手機版面</b><br>修正排行榜在部分情況下漏列玩家、最近 20 場被未開打的配對擠掉，以及手機上長暱稱把排行榜撐寬的問題。</summary>\n        <div class=\"log-body\"><ul><li>排行榜：分數較高的玩家有結果待確認時，後面符合資格的玩家也會正確列入。</li><li>最近 20 場：配對後沒有開打就取消的場次，不再佔用紀錄名額。</li><li>手機排行榜：很長的暱稱與階級名稱會自動截斷，頁面不再左右捲動。</li><li>名片設定：儲存外框時若又改選其他外框，再按一次儲存就會套用。</li><li>連不上伺服器時，積分賽頁會顯示「暫時連不上」並提供重新讀取，不再誤顯示「還沒有開放」。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.743</span> <b>積分賽頁面：我的積分、排行榜與階級外框</b><br>選單新增「積分賽」，可查看本季積分、最近 20 場與排行榜；達到階級後可在名片設定戴上階級外框。</summary>\n        <div class=\"log-body\"><ul><li>網頁版頂端列與手機底部選單新增「積分賽」分頁。</li><li>我的積分：本季分數、階級、離下一階還差幾分、勝敗與最近 20 場紀錄；定級中會顯示定級進度。</li><li>排行榜：本季前 100 名（只列入已完成定級的玩家），每分鐘更新。</li><li>階級外框：依本季最高階級解鎖，可在名片設定裡選戴；管理員發給的外框仍優先顯示。</li><li>線上對戰大廳的積分賽卡片下方新增「我的積分・排行榜」連結。</li></ul></div>\n",
  "pairs": [
   [
    "  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.744</span> <b>積分賽頁面修正：排行榜、最近 20 場與手機版面</b><br>修正排行榜在部分情況下漏列玩家、最近 20 場被未開打的配對擠掉，以及手機上長暱稱把排行榜撐寬的問題。</summary>\n        <div class=\"log-body\"><ul><li>排行榜：分數較高的玩家有結果待確認時，後面符合資格的玩家也會正確列入。</li><li>最近 20 場：配對後沒有開打就取消的場次，不再佔用紀錄名額。</li><li>手機排行榜：很長的暱稱與階級名稱會自動截斷，頁面不再左右捲動。</li><li>名片設定：儲存外框時若又改選其他外框，再按一次儲存就會套用。</li><li>連不上伺服器時，積分賽頁會顯示「暫時連不上」並提供重新讀取，不再誤顯示「還沒有開放」。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.743</span> <b>積分賽頁面：我的積分、排行榜與階級外框</b><br>選單新增「積分賽」，可查看本季積分、最近 20 場與排行榜；達到階級後可在名片設定戴上階級外框。</summary>\n        <div class=\"log-body\"><ul><li>網頁版頂端列與手機底部選單新增「積分賽」分頁。</li><li>我的積分：本季分數、階級、離下一階還差幾分、勝敗與最近 20 場紀錄；定級中會顯示定級進度。</li><li>排行榜：本季前 100 名（只列入已完成定級的玩家），每分鐘更新。</li><li>階級外框：依本季最高階級解鎖，可在名片設定裡選戴；管理員發給的外框仍優先顯示。</li><li>線上對戰大廳的積分賽卡片下方新增「我的積分・排行榜」連結。</li></ul></div>\n",
    "  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.743</span> <b>積分賽頁面：我的積分、排行榜與階級外框</b><br>選單新增「積分賽」，可查看本季積分、最近 20 場與排行榜；達到階級後可在名片設定戴上階級外框。</summary>\n        <div class=\"log-body\"><ul><li>網頁版頂端列與手機底部選單新增「積分賽」分頁。</li><li>我的積分：本季分數、階級、離下一階還差幾分、勝敗與最近 20 場紀錄；定級中會顯示定級進度。</li><li>排行榜：本季前 100 名（只列入已完成定級的玩家），每分鐘更新。</li><li>階級外框：依本季最高階級解鎖，可在名片設定裡選戴；管理員發給的外框仍優先顯示。</li><li>線上對戰大廳的積分賽卡片下方新增「我的積分・排行榜」連結。</li></ul></div>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.771\">規則：拿完獎賞卡時雙方都沒有寶可夢，由拿完的一方獲勝；招式的「選擇最多 N 張」可以選 0 張；自己的招式打到自己的寶可夢會計算弱點、減傷和太晶；對手備戰只剩不受影響的寶可夢時，老大的指令仍可使用；牌庫沒有牌時，不能用抽牌或找牌的特性。卡圖或匯出牌組圖片抓不到圖時，會自動再抓。</div>\n<div class=\"log-body\" data-ver=\"v6.770\">官網停機或沒有回應時，對戰、牌組、公布欄和卡片詳情的卡圖會自動改用本站的備用圖，下載牌組圖也一樣。放大看卡片時，原圖等 5 秒還沒好會先顯示備用圖。在 LINE 裡按 Google 登入，會改用手機的瀏覽器開啟同一頁；Facebook、Instagram 會提示改用 Safari 或 Chrome。</div>\n<div class=\"log-body\" data-ver=\"v6.769\">手機直式對戰的手牌、備戰區和戰鬥場，卡圖一段時間還沒出來，會另外向備援來源抓圖，先好的先用；圖檔載回來卻顯示不出來時，也會換來源。點開詳情看過的卡，盤面上的那一格會直接用同一張圖。對戰開始後會先把自己牌組的小圖抓好。圖還沒出來時，格子裡會先顯示卡名。</div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.771\">規則：拿完獎賞卡時雙方都沒有寶可夢，由拿完的一方獲勝；招式的「選擇最多 N 張」可以選 0 張；自己的招式打到自己的寶可夢會計算弱點、減傷和太晶；對手備戰只剩不受影響的寶可夢時，老大的指令仍可使用；牌庫沒有牌時，不能用抽牌或找牌的特性。卡圖或匯出牌組圖片抓不到圖時，會自動再抓。</div>\n<div class=\"log-body\" data-ver=\"v6.770\">官網停機或沒有回應時，對戰、牌組、公布欄和卡片詳情的卡圖會自動改用本站的備用圖，下載牌組圖也一樣。放大看卡片時，原圖等 5 秒還沒好會先顯示備用圖。在 LINE 裡按 Google 登入，會改用手機的瀏覽器開啟同一頁；Facebook、Instagram 會提示改用 Safari 或 Chrome。</div>\n<div class=\"log-body\" data-ver=\"v6.769\">手機直式對戰的手牌、備戰區和戰鬥場，卡圖一段時間還沒出來，會另外向備援來源抓圖，先好的先用；圖檔載回來卻顯示不出來時，也會換來源。點開詳情看過的卡，盤面上的那一格會直接用同一張圖。對戰開始後會先把自己牌組的小圖抓好。圖還沒出來時，格子裡會先顯示卡名。</div>\n",
    "<div class=\"log-body\" data-ver=\"v6.770\">官網停機或沒有回應時，對戰、牌組、公布欄和卡片詳情的卡圖會自動改用本站的備用圖，下載牌組圖也一樣。放大看卡片時，原圖等 5 秒還沒好會先顯示備用圖。在 LINE 裡按 Google 登入，會改用手機的瀏覽器開啟同一頁；Facebook、Instagram 會提示改用 Safari 或 Chrome。</div>\n<div class=\"log-body\" data-ver=\"v6.769\">手機直式對戰的手牌、備戰區和戰鬥場，卡圖一段時間還沒出來，會另外向備援來源抓圖，先好的先用；圖檔載回來卻顯示不出來時，也會換來源。點開詳情看過的卡，盤面上的那一格會直接用同一張圖。對戰開始後會先把自己牌組的小圖抓好。圖還沒出來時，格子裡會先顯示卡名。</div>\n"
   ],
   [
    "<div class=\"log-body\" data-ver=\"v6.746\"><ul><li>啟用後，網站賽的冠軍、亞軍、四強，以及社群賽冠軍，賽事結束後陸續自動加分。</li><li>積分賽頁新增「錦標賽獎勵積分」：各名次的分數、最少上場人數、每季上限，以及自己本季的獎勵紀錄。</li><li>還在定級的玩家先保留獎勵，完成定級後入帳。</li><li>積分賽排行榜：名片沒有填暱稱的玩家，改顯示最近一次報名錦標賽的暱稱。</li><li>積分賽配對統一從「積分賽」分頁進入，線上連線對戰的大廳不再顯示。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.745\"><ul><li>積分賽啟用計時後，對戰畫面會顯示個人剩餘時間的小視窗，可拖曳、可縮小，與錦標賽相同。</li><li>只扣輪到操作的那一方；等待對手時暫停。</li><li>總時間用完後，每個半回合有 30 秒，時間到由電腦完成必要動作並結束回合。</li><li>對手離線或關閉網頁時，時間到也會自動結束他的回合，對局不會卡住。</li><li>配對前的畫面與積分賽頁會寫明每人每場的總時間；一般對戰與錦標賽不受影響。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n     這個檔案不是給人直接開啟的片段：首頁只有在玩家展開較舊的條目時才 fetch 它，\n",
    "<div class=\"log-body\" data-ver=\"v6.746\"><ul><li>啟用後，網站賽的冠軍、亞軍、四強，以及社群賽冠軍，賽事結束後陸續自動加分。</li><li>積分賽頁新增「錦標賽獎勵積分」：各名次的分數、最少上場人數、每季上限，以及自己本季的獎勵紀錄。</li><li>還在定級的玩家先保留獎勵，完成定級後入帳。</li><li>積分賽排行榜：名片沒有填暱稱的玩家，改顯示最近一次報名錦標賽的暱稱。</li><li>積分賽配對統一從「積分賽」分頁進入，線上連線對戰的大廳不再顯示。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.745\"><ul><li>積分賽啟用計時後，對戰畫面會顯示個人剩餘時間的小視窗，可拖曳、可縮小，與錦標賽相同。</li><li>只扣輪到操作的那一方；等待對手時暫停。</li><li>總時間用完後，每個半回合有 30 秒，時間到由電腦完成必要動作並結束回合。</li><li>對手離線或關閉網頁時，時間到也會自動結束他的回合，對局不會卡住。</li><li>配對前的畫面與積分賽頁會寫明每人每場的總時間；一般對戰與錦標賽不受影響。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.744\"><ul><li>排行榜：分數較高的玩家有結果待確認時，後面符合資格的玩家也會正確列入。</li><li>最近 20 場：配對後沒有開打就取消的場次，不再佔用紀錄名額。</li><li>手機排行榜：很長的暱稱與階級名稱會自動截斷，頁面不再左右捲動。</li><li>名片設定：儲存外框時若又改選其他外框，再按一次儲存就會套用。</li><li>連不上伺服器時，積分賽頁會顯示「暫時連不上」並提供重新讀取，不再誤顯示「還沒有開放」。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n     這個檔案不是給人直接開啟的片段：首頁只有在玩家展開較舊的條目時才 fetch 它，\n"
   ]
  ]
 }
};

export function revertV6783IfPresent(path, source) {
  const edit = V6783_EDITS[path];
  let text = revertV6784IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6783 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
