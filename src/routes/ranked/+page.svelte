<script lang="ts">
  // ⭐v6.743 積分賽頁（站長 2026-12-21 確認預覽：我的積分、最近 20 場、排行榜、階級與外框）。
  //   ・請求：打開本頁時讀一次狀態＋排行榜＋（有登入才）最近 20 場；不輪詢。登入狀態改變（登入／換帳號）才重讀一次。
  //     伺服器端排行榜是全站共用 60 秒快取、最近 20 場每人 15 秒快取（Rule 92）。
  //   ・桌機（≥1024px）左右兩欄；手機直排（v6.778 起不再分兩個分頁）。寬窄判斷用 JS（matchMedia(WIDE_QUERY)，斷點只有一份）。
  //   ・全頁零 at-html：暱稱是玩家自由輸入。
  import { onMount } from 'svelte';
  import { onAuthStateChanged } from 'firebase/auth';
  import { auth } from '$lib/firebase';
  import { base } from '$app/paths';
  import BattleTabs from '$lib/battle-entry/BattleTabs.svelte';
  import AvatarCircle from '$lib/profile/AvatarCircle.svelte';
  import PlayerProfileModal from '$lib/profile/PlayerProfileModal.svelte';
  import type { ProfileLookupTarget } from '$lib/profile/profile-api';
  import { ensureMyProfileCached } from '$lib/profile/my-profile-cache';
  import { accountCache, accountDisplayName } from '$lib/account/account-store';
  import { friendsCtxFromAuth } from '$lib/friends/auth-ctx';
  import { WIDE_QUERY } from '$lib/site-theme';
  import {
    rankedStatus, rankedLeaderboard, rankedHistory, rankedBlockText,
    type RankedStatus, type RankedBoard, type RankedHistoryRow, type RankedRewardRow,
  } from '$lib/ranked/ranked-api';
  import RankedMatchPanel from '$lib/ranked/RankedMatchPanel.svelte';
  import { rankedReplayMap, takeRankedReturn, RANKED_RETURN_REFRESH_MS } from '$lib/ranked/ranked-match-client';
  import { casualMatchAvailable } from '$lib/casual-match/match-api';
  import { listReplays, correctReplayResults } from '$lib/game/replay-store';
  import { rankedWindowText, rankedProgress, rankedTierClass, rankedTimeText, rankedRewardRule, rankedRewardNote, rankedIdleText } from '$lib/ranked/ranked-view';

  let wide = $state(false);
  let allBoard = $state(false), allHist = $state(false);   // ⭐v6.778 先列前幾筆，按了才全部列出（資料本來就在，不另外查）
  let loading = $state(true);
  let status = $state<RankedStatus | null>(null);
  let board = $state<RankedBoard | null>(null);
  let hist = $state<RankedHistoryRow[] | null>(null);
  let rewards = $state<RankedRewardRow[]>([]);   // ⭐v6.746 錦標賽獎勵
  let replays = $state<Map<string, string>>(new Map());   // ⭐v6.747 這台瀏覽器存的回放：對局 id → 回放 id
  let uid = $state('');
  let loggedIn = $state(false);
  let profileTarget = $state<ProfileLookupTarget | null>(null);
  let loadSeq = 0;

  const readStatus = () => rankedStatus();   // 沒登入也讀（階級名稱、開放時段要用；伺服器沒有 token 時不讀個人資料）
  const readAll = (isLogged: boolean) => Promise.all([readStatus(), rankedLeaderboard(), isLogged ? rankedHistory() : Promise.resolve(null)]);
  async function load(isLogged: boolean) {
    const seq = ++loadSeq;
    loading = true;
    const [st, lb, hs] = await readAll(isLogged);
    if (seq !== loadSeq) return;   // 讀取期間換了帳號 ⇒ 舊結果不採用
    status = st; board = lb; hist = hs ? hs.rows : null; rewards = hs ? hs.rewards : [];
    loading = false;
    await readReplays(seq);
  }
  /** 這台瀏覽器存的回放（只讀瀏覽器自己的資料，不發請求）。 */
  async function readReplays(seq: number) {
    const owner = uid;
    if (!owner || !hist?.length) return;
    await correctReplayResults(hist.filter((h) => h.state === 'scored'), owner);
    const list = await listReplays(owner).catch(() => []);
    if (seq === loadSeq && owner === uid) replays = rankedReplayMap(list);
  }

  /** ⭐v6.747 只重讀狀態（開放時間到了、或剛才讀失敗）。⚠ 不可用 load()：它會把整頁換成「讀取中」⇒ 配對卡片重建、進行中的配對被取消。 */
  async function recheck() { const seq = loadSeq, st = await readStatus(); if (seq === loadSeq && st) status = st; }
  /** ⭐v6.747 剛打完一場回來：結算要等對手那邊回報 ⇒ 稍後安靜地補讀一次（只有這一次）。 */
  async function refreshQuiet() {
    const seq = loadSeq, [st, lb, hs] = await readAll(loggedIn);
    if (seq !== loadSeq) return;
    if (st) status = st;
    if (lb) board = lb;
    if (hs) { hist = hs.rows; rewards = hs.rewards; await readReplays(seq); }   // 剛打完的那一場也要有回放鈕
  }

  onMount(() => {
    const back = takeRankedReturn() ? setTimeout(() => { void refreshQuiet(); }, RANKED_RETURN_REFRESH_MS) : null;
    const mq = matchMedia(WIDE_QUERY);
    const onMq = () => { wide = mq.matches; };
    onMq();
    mq.addEventListener('change', onMq);
    // ⭐v6.764 分頁放在背景超過 1 分鐘再回來（例如電腦打到一半改用手機）⇒ 重讀一次狀態，才看得到「回到對戰」
    let hidAt = 0;
    const onVis = () => { if (document.visibilityState !== 'visible') { hidAt = Date.now(); return; } if (loggedIn && !loading && hidAt && Date.now() - hidAt > 60000) void recheck(); hidAt = 0; };
    document.addEventListener('visibilitychange', onVis);
    let lastUid: string | null = null;
    const unsub = onAuthStateChanged(auth, (u) => {
      const logged = !!u && !u.isAnonymous;
      const id = logged && u ? u.uid : '';
      if (id === lastUid) return;
      lastUid = id;
      uid = id; loggedIn = logged; replays = new Map();
      void load(logged);
    });
    return () => { if (back) clearTimeout(back); unsub(); mq.removeEventListener('change', onMq); document.removeEventListener('visibilitychange', onVis); loadSeq++; };
  });

  const visible = $derived(!!(board?.visible || status?.visible));
  // ⭐v6.744（Sol 審查 P3）狀態與排行榜兩個請求都失敗（斷線、伺服器暫時異常）≠ 管理員沒開放 ⇒ 分開顯示
  const offline = $derived(!status && !board);
  const tiers = $derived(status?.tiers ?? []);
  const me = $derived(status?.me ?? null);
  const prog = $derived(me && !me.placement ? rankedProgress(me.rating, tiers) : null);
  const tierName = (i: number | null | undefined) => (i != null && tiers[i] ? tiers[i].name : '');
  const winRate = $derived(me && me.wins + me.losses > 0 ? Math.round((me.wins / (me.wins + me.losses)) * 100) : null);
  const myFrame = $derived(me && !me.placement && me.tier != null && tiers[me.tier] ? tiers[me.tier].frame : null);
  // ⭐v6.750 自己的名片頭像與暱稱：讀本機存檔（帳號圖示同一份，在面板改了名片會立刻跟著變）；存檔是別的帳號 ⇒ 不用
  const mine = $derived($accountCache && $accountCache.uid === uid ? $accountCache : null);
  const myAvatar = $derived(mine?.avatar ?? null);
  const myNick = $derived(accountDisplayName(mine) || '玩家');
  // 這台瀏覽器從沒讀過名片 ⇒ 補讀一次（只有真的要顯示「我的積分」時）
  $effect(() => { if (uid && me) void ensureMyProfileCached(uid); });
  const unlocked = $derived(new Set(status?.frames ?? []));
  const placementGames = $derived(status?.placementGames ?? 0);
  const toBoard = $derived(me ? Math.max(0, (board?.minGames ?? 0) - me.games) : 0);   // ⭐v6.760 上榜門檻與定級分開（伺服器 minGames）

  function histDelta(r: RankedHistoryRow): string {
    if (r.placing) return '定級';
    if (r.state !== 'scored' || r.before == null || r.after == null) return '±0';
    const d = r.after - r.before;
    return (d >= 0 ? '+' : '') + d;
  }
  function histNote(r: RankedHistoryRow): string {
    if (r.placing) return '定級賽';
    if (r.state === 'voided') return '已作廢';
    if (r.state === 'pending') return '結算中';
    if (r.state === 'unscored') return '不計分' + (rankedBlockText(r.blockReason) ? '（' + rankedBlockText(r.blockReason) + '）' : '');
    return '';
  }
  function openCard(profileKey: string, nick: string) {
    if (profileKey) profileTarget = { profileKey, fallbackNick: nick };
  }
</script>

<svelte:head>
  <title>積分賽 — PTCG 實體賽事演練</title>
</svelte:head>

<main class="rk-page be-hub" class:wide>
  <BattleTabs active="ranked" />
  {#snippet seasonChips()}
    <div class="chips">
      {#if status?.season || board?.season}<span class="chip">{(status?.season ?? board?.season)?.name}</span>{/if}
      {#if status}
        {#if status.open}<span class="chip open">● 開放中 {rankedWindowText(status.windows)}</span>
        {:else}<span class="chip">休息中（開放時段 {rankedWindowText(status.windows)}）</span>{/if}
      {/if}
    </div>
  {/snippet}
  {#if loading || offline || !visible || !casualMatchAvailable() || !status?.visible}
    {@render seasonChips()}
  {/if}

  {#if loading}
    <p class="rk-muted">讀取中…</p>
  {:else if offline}
    <section class="card">
      <p class="rk-muted">暫時連不上積分賽，請檢查網路後再試一次。</p>
      <button type="button" class="rk-retry" onclick={() => { void load(loggedIn); }}>重新讀取</button>
    </section>
  {:else if !visible}
    <section class="card"><p class="rk-muted">積分賽目前還沒有開放。</p></section>
  {:else}
    <div class="grid" class:wide>
      <!-- ⭐v6.747 配對直接在本頁。⚠ 寬窄版都在同一個位置、只由格線決定擺哪裡：放進 {#if wide} 裡的話，手機旋轉或縮放視窗會重建卡片 ⇒ 配對被取消 -->
      <!--   測試站沒有連線伺服器 ⇒ 不顯示 -->
      {#if casualMatchAvailable()}
        <div class="c-match">
          {#if status?.visible}<RankedMatchPanel {status} {uid} onrecheck={recheck} {seasonChips} />
          {:else if !status}<section class="card"><p class="rk-muted">暫時讀不到積分賽的狀態。</p><button type="button" class="rk-retry" onclick={() => { void recheck(); }}>重新讀取</button></section>{/if}
        </div>
      {/if}
        <div class="col">
          {#if loggedIn}
          <section class="card" aria-label="我的積分">
            <h2>📊 我的積分</h2>
            {#if !status || status.seasonError}
              <p class="rk-muted">暫時讀不到自己的積分，請稍後再試。</p>
            {:else if !status.season}
              <p class="rk-muted">目前沒有進行中的賽季。</p>
            {:else if !me}
              <p class="rk-muted">本季還沒有打過積分賽。打完第一場就會出現在這裡。</p>
            {:else}
              <div class="me">
                <AvatarCircle avatar={myAvatar} frame={myFrame} name={myNick} size={72} />
                <div class="me-info">
                  {#if me.placement}
                    <span class="placing">定級中</span>
                    <div class="me-place">定級賽 {me.games} ／ {placementGames} 場</div>
                  {:else}
                    <span class="tier-pill {rankedTierClass(me.tier)}">{tierName(me.tier)}</span>
                    <div class="me-rating">{me.rating}{#if me.peakTier != null}<small>本季最高：{tierName(me.peakTier)}</small>{/if}</div>
                  {/if}
                </div>
              </div>
              {#if me.placement}
                <div class="dots" aria-hidden="true">{#each Array.from({ length: placementGames }) as _, i (i)}<i class:on={i < me.games}></i>{/each}</div>
                <p class="note">再打 {Math.max(0, placementGames - me.games)} 場完成定級，之後才會顯示積分、階級與 PR。</p>
              {:else if prog}
                <div class="prog" aria-hidden="true"><i style:width={prog.pct + '%'}></i></div>
                <div class="prog-txt">
                  {#if prog.next}
                    <span>{prog.cur.name} {prog.cur.min}</span><span>距離 <b>{prog.next.name}</b> 還差 <b>{prog.need}</b> 分</span><span>{prog.next.name} {prog.next.min}</span>
                  {:else}
                    <span>已達最高階級 <b>{prog.cur.name}</b></span>
                  {/if}
                </div>
              {/if}
              <!-- ⭐v6.755 自己的 PR（只有本人看得到；伺服器約每 10 分鐘統計一次） -->
              {#if board && 'myPct' in board && !me.placement}
                <div class="pr">{#if board.myPct}<b>PR {board.myPct}</b><span>{board.myPct > 1 ? `積分高於約 ${board.myPct}% 的玩家` : '和本季完成定級的玩家相比'}</span>{:else}<b>PR —</b><span>{me.hold ? '有一場結果正在確認，確認後才會計算' : '目前沒有資料：約 10 分鐘統計一次，完成定級的玩家滿 20 位才會顯示'}</span>{/if}</div>
              {/if}
              <div class="stats">
                <div class="stat"><b>{me.games}</b><span>場數</span></div>
                <div class="stat"><b>{me.wins}</b><span>勝</span></div>
                <div class="stat"><b>{me.losses}</b><span>敗</span></div>
                <div class="stat"><b>{board?.myRank ? '#' + board.myRank : '—'}</b><span>名次</span></div>
              </div>
              <p class="note">
                {#if winRate != null}勝率 {winRate}%。{/if}{#if status?.dailyScoredCap}今天已計分 {me.todayScored ?? 0} ／ {status.dailyScoredCap} 場。{/if}
                {#if rankedIdleText(me.decay, Date.now())}<br /><span class:idle={(me.decay?.pts ?? 0) > 0}>{rankedIdleText(me.decay, Date.now())}</span>{/if}
                {#if me.hold}<br />有一場結果正在等管理員確認，確認前不能排積分賽。{/if}
              </p>
            {/if}
          </section>
          {/if}

          {#if status?.reward && (rankedRewardRule(status.reward.site, status.reward.minSite) || rankedRewardRule(status.reward.comm, status.reward.minComm))}
            <!-- ⭐v6.746 錦標賽名次獎勵積分 -->
            <section class="card o4" aria-label="錦標賽獎勵積分">
              <h2>🏆 錦標賽獎勵積分 <small><a class="rw-link" href="{base}/tournament">前往錦標賽 →</a></small></h2>
              <dl class="rw-rule">
                {#if rankedRewardRule(status.reward.site, status.reward.minSite)}<dt>網站賽</dt><dd>{rankedRewardRule(status.reward.site, status.reward.minSite)}</dd>{/if}
                {#if rankedRewardRule(status.reward.comm, status.reward.minComm)}<dt>社群賽</dt><dd>{rankedRewardRule(status.reward.comm, status.reward.minComm)}</dd>{/if}
              </dl>
              <p class="note">每季最多 {status.reward.cap} 分</p>
              {#if rewards.length}
                <ul class="rw-list">
                  {#each rewards as r, i (i)}
                    <li><span class="rw-ev">{r.event}</span><span class="rw-pl">{r.place === 'champion' ? '冠軍' : r.place === 'runnerUp' ? '亞軍' : '四強'}</span><b class:off={r.status !== 'applied'}>+{r.points}</b><span class="rw-st">{rankedRewardNote(r, me?.placement ?? true)}</span></li>
                  {/each}
                </ul>
              {/if}
            </section>
          {/if}

          {#if !wide && tiers.length}
            {@render tierCard()}
          {/if}

          {#if loggedIn}
            <section class="card o2" aria-label="最近 20 場">
              <h2>🕘 最近 20 場 <small>只算積分賽</small></h2>
              {#if !hist}
                <p class="rk-muted">暫時讀不到對戰紀錄，請稍後再試。</p>
              {:else if !hist.length}
                <p class="rk-muted">本季還沒有對戰紀錄。</p>
              {:else}
                <ul class="hist">
                  {#each allHist ? hist : hist.slice(0, wide ? 8 : 5) as r, i (i)}
                    <li>
                      <span class="res" class:w={r.state === 'scored' && r.won === true} class:l={r.state === 'scored' && r.won === false}>{r.won === true ? '勝' : r.won === false ? '敗' : '—'}</span>
                      <div class="h-main">
                        <div class="h-opp">vs {r.oppNick}{#if tierName(r.oppTier)}<span class="h-tier">{tierName(r.oppTier)}</span>{/if}</div>
                        <div class="h-sub">{rankedTimeText(r.at)}{#if histNote(r)}・{histNote(r)}{/if}</div>
                      </div>
                      {#if r.gameId && replays.has(r.gameId)}<a class="rp" href="{base}/game?rkreplay={encodeURIComponent(replays.get(r.gameId) ?? '')}" aria-label={'看回放：對 ' + r.oppNick}>▶<span class="rp-t">&nbsp;回放</span></a>{/if}
                      <div class="h-delta">
                        <b class:up={r.state === 'scored' && r.after != null && r.before != null && r.after >= r.before} class:dn={r.state === 'scored' && r.after != null && r.before != null && r.after < r.before}>{histDelta(r)}</b>
                        {#if r.state === 'scored' && r.before != null && r.after != null}<span>{r.before} → {r.after}</span>{/if}
                      </div>
                    </li>
                  {/each}
                </ul>
                {#if !allHist && hist.length > (wide ? 8 : 5)}<button type="button" class="more" onclick={() => { allHist = true; }}>顯示全部 {hist.length} 場 ▾</button>{/if}
              {/if}
            </section>
          {/if}
        </div>

        <div class="col c-board">
          <section class="card o3" aria-label="排行榜">
            <h2>🏅 排行榜 <small>前 {board?.size ?? 100} 名・每分鐘更新</small></h2>
            {#if loggedIn && me}
              <div class="mine-bar">
                <AvatarCircle avatar={myAvatar} frame={myFrame} name={myNick} size={26} />
                <span>我的名次</span>
                <b>{board?.myRank ? '#' + board.myRank : me.placement ? '定級中' : toBoard > 0 ? '再打 ' + toBoard + ' 場上榜' : me.offBoard ? '太久沒打，暫不列入' : '未進前 ' + (board?.size ?? 100) + ' 名'}</b>
                {#if !me.placement}<span class="mine-rt">{me.rating} 分</span>{/if}
              </div>
            {/if}
            {#if !board || !board.rows}
              <p class="rk-muted">暫時讀不到排行榜，請稍後再試。</p>
            {:else if !board.season}
              <p class="rk-muted">目前沒有進行中的賽季。</p>
            {:else if !board.rows.length}
              <p class="rk-muted">本季還沒有玩家上榜。</p>
            {:else}
              <table class="lb">
                <thead><tr><th class="rk">名次</th><th>玩家</th><th class="tr">階級</th><th class="num">積分</th></tr></thead>
                <tbody>
                  {#each allBoard ? board.rows : board.rows.slice(0, wide ? 10 : 5) as r (r.rank)}
                    <tr class:me-row={board.myRank === r.rank}>
                      <td class="rk">{#if r.rank <= 3}<span class="medal" aria-label={'第 ' + r.rank + ' 名'}>{r.rank === 1 ? '🥇' : r.rank === 2 ? '🥈' : '🥉'}</span>{:else}{r.rank}{/if}</td>
                      <td>
                        <button type="button" class="pl" onclick={() => openCard(r.profileKey, r.nick)} disabled={!r.profileKey} title={r.profileKey ? '查看名片' : ''}>
                          <AvatarCircle avatar={r.avatar} frame={r.avatarFrame} name={r.nick} size={wide ? 30 : 24} />
                          <span class="pl-nick" title={r.nick}>{r.nick}</span>
                        </button>
                      </td>
                      <td class="tr"><span class="tier-pill {rankedTierClass(r.tier)}" title={tierName(r.tier)}>{tierName(r.tier)}</span></td>
                      <td class="num rt">{r.rating}</td>
                    </tr>
                  {/each}
                </tbody>
              </table>
              {#if board.rows.length > (wide ? 10 : 5)}<button type="button" class="more" onclick={() => { allBoard = !allBoard; }}>{allBoard ? '只看前面 ▴' : `顯示全部 ${board.rows.length} 名 ▾`}</button>{/if}
              <p class="lb-foot">打滿 {board.minGames} 場才會上榜（禁賽、保留中{#if board.idleDays}、{board.idleDays} 天沒打的{/if}不列入）</p>
            {/if}
          </section>
          {#if wide && tiers.length}
            {@render tierCard()}
          {/if}
        </div>
    </div>
  {/if}
  <PlayerProfileModal open={!!profileTarget} target={profileTarget} viewerUid={uid} getAuthCtx={friendsCtxFromAuth} onclose={() => { profileTarget = null; }} />
</main>

{#snippet tierCard()}
  <section class="card o5" aria-label="階級與外框">
    <h2>🎖️ 階級與外框 <small>達到階級即解鎖，到名片設定自己選戴</small></h2>
    <div class="tiers">
      {#each tiers as t, i (i)}
        <div class="tier" class:cur={!!me && !me.placement && me.tier === i} class:locked={!!t.frame && !unlocked.has(t.frame)}>
          <AvatarCircle frame={t.frame} name={t.name} size={44} />
          <b>{t.frame && unlocked.has(t.frame) ? '✓ ' : t.frame ? '🔒 ' : ''}{t.name}</b>
          <span>{i === 0 ? '起始' : t.min + ' 分'}</span>
        </div>
      {/each}
    </div>
  </section>
{/snippet}

<style>
  .rk-page { color: var(--ui-text); }
  .rk-muted { color: var(--ui-text-muted); margin: 4px 0; }
  .chip { display: inline-flex; align-items: center; gap: 6px; padding: 2px 10px; margin-right: 6px; border-radius: 999px; border: 1px solid var(--ui-border); background: var(--ui-bg-elev); font-size: 13px; color: var(--ui-text-muted); max-width: 100%; overflow-wrap: anywhere; }
  .chip.open { color: var(--ui-accent); border-color: var(--ui-accent); font-weight: 600; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px 8px; margin: 0 0 12px; }
  .chips:empty { display: none; }
  .chips .chip { margin: 0; min-height: 32px; box-sizing: border-box; }
  .grid.wide { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0 16px; align-items: start; }
  .grid.wide > .c-match { grid-column: 1 / -1; }
  /* 手機直排：我的積分 → 最近 20 場 → 排行榜 → 獎勵 → 階級 */
  .grid:not(.wide) { display: flex; flex-direction: column; }
  .grid:not(.wide) > .col { display: contents; }
  .grid:not(.wide) .o2 { order: 2; } .grid:not(.wide) .o3 { order: 3; } .grid:not(.wide) .o4 { order: 4; } .grid:not(.wide) .o5 { order: 5; }
  .more { display: block; width: 100%; min-height: 44px; margin-top: 10px; border: 1px solid var(--ui-border); border-radius: 10px; background: var(--ui-bg); color: var(--ui-link); font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; }
  .col { min-width: 0; }
  .card { background: var(--ui-bg-elev); border: 1px solid var(--ui-border); border-radius: 14px; box-shadow: var(--ui-shadow); padding: 14px; margin-bottom: 12px; }
  .grid.wide .card { padding: 18px; margin-bottom: 16px; }
  .card h2 { margin: 0 0 12px; font-size: 16px; display: flex; align-items: baseline; gap: 8px; }
  .card h2 small { margin-left: auto; font-weight: 400; color: var(--ui-text-muted); font-size: 12px; text-align: right; }
  .me { display: flex; align-items: center; gap: 22px; padding-left: 10px; }
  .me-info { min-width: 0; flex: 1; }
  .me-rating { font-size: 40px; font-weight: 800; line-height: 1.1; font-variant-numeric: tabular-nums; }
  .me-rating small { font-size: 13px; font-weight: 500; color: var(--ui-text-muted); margin-left: 6px; }
  .me-place { font-size: 20px; font-weight: 700; margin-top: 6px; }
  .placing { display: inline-block; font-weight: 700; padding: 1px 10px; border-radius: 999px; font-size: 13px; background: var(--ui-bg-sunken); border: 1px dashed var(--ui-text-muted); color: var(--ui-text-muted); }
  .dots { display: flex; gap: 6px; margin: 12px 0 4px; }
  .dots i { flex: 1; height: 8px; border-radius: 999px; background: var(--ui-bg-sunken); border: 1px solid var(--ui-border); }
  .dots i.on { background: var(--ui-accent); border-color: var(--ui-accent); }
  .prog { margin: 14px 0 4px; height: 10px; border-radius: 999px; background: var(--ui-bg-sunken); border: 1px solid var(--ui-border); overflow: hidden; }
  .prog i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #7dd3fc, #0284c7); }
  .prog-txt { display: flex; justify-content: space-between; gap: 6px; font-size: 12px; color: var(--ui-text-muted); }
  .prog-txt b { color: var(--ui-text); }
  .stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 14px; }
  .stat { background: var(--ui-bg-sunken); border-radius: 10px; padding: 8px 4px; text-align: center; }
  .stat b { display: block; font-size: 17px; font-variant-numeric: tabular-nums; }
  .stat span { font-size: 12px; color: var(--ui-text-muted); }
  .note { font-size: 12px; color: var(--ui-text-muted); margin: 10px 0 0; }
  .note .idle { color: var(--ui-danger); font-weight: 600; }
  /* 階級顏色（依階級序號；兩個主題各自挑過對比） */
  .tier-pill { display: inline-block; font-weight: 700; padding: 1px 10px; border-radius: 999px; font-size: 13px; border: 1px solid currentColor; color: var(--ui-text-muted); white-space: nowrap; }
  .tier-pill.t0 { color: #8a5a2b; } .tier-pill.t1 { color: #4b6a86; } .tier-pill.t2 { color: #8a6100; }
  .tier-pill.t3 { color: #3f51b5; } .tier-pill.t4 { color: #a12a72; } .tier-pill.t5 { color: #b4370f; }
  :global(html[data-theme='dark']) .tier-pill.t0 { color: #e0b58a; } :global(html[data-theme='dark']) .tier-pill.t1 { color: #bcd4ea; }
  :global(html[data-theme='dark']) .tier-pill.t2 { color: #ffd35a; } :global(html[data-theme='dark']) .tier-pill.t3 { color: #b9c3ff; }
  :global(html[data-theme='dark']) .tier-pill.t4 { color: #ffb0dc; } :global(html[data-theme='dark']) .tier-pill.t5 { color: #ffb08a; }
  .hist { list-style: none; margin: 0; padding: 0; }
  .hist li { display: flex; align-items: center; gap: 10px; padding: 8px 2px; border-top: 1px solid var(--ui-border); }
  .hist li:first-child { border-top: 0; }
  .res { flex: none; width: 28px; height: 28px; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center; font-weight: 800; font-size: 13px; background: var(--ui-bg-sunken); color: var(--ui-text-muted); }
  .res.w { background: var(--ui-accent-soft); color: var(--ui-accent); }
  .res.l { background: var(--ui-bg-sunken); color: var(--ui-danger); }
  .h-main { min-width: 0; flex: 1; }
  .h-opp { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .h-tier { font-weight: 400; font-size: 12px; color: var(--ui-text-muted); margin-left: 6px; }
  .h-sub { font-size: 12px; color: var(--ui-text-muted); }
  .rp { flex: none; display: inline-flex; align-items: center; min-height: 32px; box-sizing: border-box; padding: 4px 10px; border-radius: 999px; border: 1px solid var(--ui-accent); color: var(--ui-accent); font-size: 12px; font-weight: 700; text-decoration: none; white-space: nowrap; }
  @media (max-width: 379px) { .rp { min-width: 36px; justify-content: center; } .rp-t { display: none; } }
  .h-delta { flex: none; min-width: 74px; text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .h-delta b { display: block; font-size: 14px; color: var(--ui-text-muted); }
  .h-delta b.up { color: var(--ui-accent); } .h-delta b.dn { color: var(--ui-danger); }
  .h-delta span { font-size: 12px; color: var(--ui-text-muted); }
  .tiers { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .grid.wide .tiers { grid-template-columns: repeat(6, 1fr); }
  .tier { display: flex; flex-direction: column; align-items: center; min-width: 0; padding: 14px 4px 8px; border-radius: 12px; background: var(--ui-bg-sunken); border: 1px solid transparent; }
  .tier.cur { border-color: var(--ui-accent); background: var(--ui-accent-soft); }
  .tier.locked :global(.prof-av-wrap) { filter: grayscale(1); opacity: 0.45; }
  .tier b { display: block; margin-top: 12px; font-size: 13px; max-width: 100%; text-align: center; overflow-wrap: anywhere; }
  .tier span { font-size: 11px; color: var(--ui-text-muted); }
  .mine-bar { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 10px; background: var(--ui-accent-soft); border: 1px solid var(--ui-accent); margin-bottom: 10px; font-size: 13px; }
  .mine-bar b { font-size: 15px; }
  .mine-rt { margin-left: auto; }
  /* ⭐v6.744（Sol 審查 P2-8）固定欄寬：玩家欄吃剩下的寬度，長暱稱、長階級名一律截斷（不可把手機頁面撐寬） */
  .lb { width: 100%; border-collapse: collapse; table-layout: fixed; }
  /* 手機：欄寬與欄距縮小，320 寬時玩家欄仍留得下 5～6 個字（複審 P3-F）；桌機放寬 */
  .lb th.rk { width: 26px; }
  .lb th.tr { width: 56px; }
  .lb th.num { width: 44px; }
  .lb td.tr .tier-pill { padding: 1px 6px; }
  .rk-page.wide .lb td.tr .tier-pill { padding: 1px 10px; }
  .rk-page.wide .lb th.rk { width: 40px; }
  .rk-page.wide .lb th.tr { width: 84px; }
  .rk-page.wide .lb th.num { width: 72px; }
  .lb td.tr .tier-pill { max-width: 100%; overflow: hidden; text-overflow: ellipsis; vertical-align: middle; box-sizing: border-box; }
  .lb th { font-size: 12px; color: var(--ui-text-muted); font-weight: 600; text-align: left; padding: 6px 4px; border-bottom: 1px solid var(--ui-border); }
  .lb td { padding: 7px 4px; border-bottom: 1px solid var(--ui-border); vertical-align: middle; }
  .rk-page.wide .lb th, .rk-page.wide .lb td { padding-left: 6px; padding-right: 6px; }
  .lb tr.me-row td { background: var(--ui-accent-soft); }
  .lb .rk { font-weight: 800; font-variant-numeric: tabular-nums; text-align: center; }
  .lb .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .lb .rt { font-weight: 800; font-size: 15px; }
  .medal { font-size: 18px; }
  .pl { display: flex; align-items: center; gap: 8px; padding: 2px 0 2px 2px; border: 0; background: transparent; color: inherit; font: inherit; font-weight: 600; cursor: pointer; text-align: left; min-width: 0; max-width: 100%; overflow: hidden; }
  .pl > :global(*) { flex: none; }
  .pl:disabled { cursor: default; }
  .pl > .pl-nick { flex: 1 1 auto; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .rw-link { color: var(--ui-accent); font-weight: 600; }
  .rw-rule { display: grid; grid-template-columns: auto 1fr; gap: 6px 12px; margin: 0; font-size: 14px; }
  .rw-rule dt { font-weight: 700; } .rw-rule dd { margin: 0; }
  .rw-list { list-style: none; margin: 10px 0 0; padding: 0; }
  .rw-list li { display: flex; align-items: baseline; gap: 8px; padding: 7px 2px; border-top: 1px solid var(--ui-border); font-size: 14px; }
  .rw-ev { flex: 1 1 auto; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .rw-pl, .rw-st { flex: none; font-size: 12px; color: var(--ui-text-muted); }
  .rw-list b { flex: none; color: var(--ui-accent); font-variant-numeric: tabular-nums; } .rw-list b.off { color: var(--ui-text-muted); }
  .rk-retry { margin-top: 8px; padding: 8px 16px; border-radius: 10px; border: 1px solid var(--ui-border); background: var(--ui-bg-sunken); color: var(--ui-text); font: inherit; font-weight: 600; cursor: pointer; }
  .lb-foot { text-align: center; color: var(--ui-text-muted); font-size: 12px; margin: 10px 0 0; }
  .pr { display: flex; align-items: center; gap: 10px; margin: 12px 0 0; padding: 10px 14px; border-radius: 12px; background: var(--ui-accent-soft); color: var(--ui-text); }
  .pr b { flex: none; font-size: 20px; font-variant-numeric: tabular-nums; color: var(--ui-link); }
  .pr span { min-width: 0; font-size: 13px; line-height: 1.5; }
</style>
