<style>
  /* ⭐v6.778「對戰」分頁的版面（只有樣式）。為什麼獨立成一支：對戰頁不能再加 @media、大廳淺色規則由產生器掃描對戰頁樣式產生（同 LobbyUnify 的理由）。
     全部限定在 .be-hub／.tourn-lobby 底下、而且 html 沒有 data-battle-view ⇒ 牌桌與房間畫面不受影響。顏色一律讀 --ui-* 色票。 */
  :global(html:not([data-battle-view]) body .lobby .be-card.be-card) { position: relative; box-sizing: border-box; min-width: 0; margin: 0 0 16px; padding: 16px 18px; border: 1px solid var(--ui-border); border-radius: 14px; background: var(--ui-bg-elev); box-shadow: var(--ui-shadow); color: var(--ui-text); text-align: left; }
  :global(html:not([data-battle-view]) body .lobby .be-card.be-card h2),
  :global(html:not([data-battle-view]) body .lobby .be-card.be-card > h3) { display: flex; align-items: center; gap: 8px; margin: 0 0 12px; color: var(--ui-text); font-size: 17px; font-weight: 700; }
  :global(html:not([data-battle-view]) body .lobby .be-card h2 small) { color: var(--ui-text-muted); font-size: 13px; font-weight: 400; }
  :global(html:not([data-battle-view]) body .lobby .be-ico) { font-size: 28px; line-height: 1; }
  :global(html:not([data-battle-view]) body .lobby .be-card .warn) { color: var(--ui-danger); }

  :global(html:not([data-battle-view]) .be-cards) { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 16px; margin: 0 0 16px; }
  :global(html:not([data-battle-view]) body .lobby .be-cards > .be-card.be-card) { display: flex; flex-direction: column; gap: 10px; margin: 0; }
  :global(html:not([data-battle-view]) body .lobby .be-cards > .be-card.be-card h2) { margin: 0; font-size: 20px; }
  :global(html:not([data-battle-view]) body .lobby .be-cards > .be-card.be-card > .be-btns:last-of-type) { margin-top: auto; }
  :global(html:not([data-battle-view]) .be-btns) { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 8px; }
  :global(html:not([data-battle-view]) body .be-hub .be-btns.be-btns > button.btn-primary, html:not([data-battle-view]) body .be-hub .be-btns.be-btns > button.btn-secondary) { min-height: 48px; margin: 0; padding: 8px 10px; font-size: 16px; font-weight: 700; }

  :global(html:not([data-battle-view]) .be-p2) { position: relative; }
  :global(html:not([data-battle-view]) .be-pick) { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 56px; box-sizing: border-box; padding: 5px 12px 5px 8px; border: 1px solid var(--ui-accent); border-radius: 11px; background: var(--ui-bg); color: var(--ui-text); font: inherit; text-align: left; cursor: pointer; }
  :global(html:not([data-battle-view]) .be-pick:disabled) { opacity: 0.6; cursor: default; }
  :global(html:not([data-battle-view]) .be-pick:focus-visible) { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
  :global(html:not([data-battle-view]) .be-pick-t) { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  :global(html:not([data-battle-view]) .be-pick-t small) { color: var(--ui-text-muted); font-size: 13px; }
  :global(html:not([data-battle-view]) .be-pick-t b) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 15px; }
  :global(html:not([data-battle-view]) .be-chg) { flex: none; color: var(--ui-link); font-size: 15px; font-weight: 700; }

  :global(html:not([data-battle-view]) body .lobby .be-match.be-match.searching) { border: 2px solid var(--ui-accent); background: var(--ui-accent-soft); }
  :global(html:not([data-battle-view]) body .lobby .be-match .cm-status) { padding: 0; border: 0; background: none; color: var(--ui-text); }
  :global(html:not([data-battle-view]) .be-rk) { display: flex; flex-direction: column; gap: 8px; padding-top: 10px; border-top: 1px solid var(--ui-border); }
  :global(html:not([data-battle-view]) body .lobby .be-rk .cri-title) { color: var(--ui-text); font-weight: 700; }
  :global(html:not([data-battle-view]) body .lobby .be-rk .cri-sub) { color: var(--ui-text-muted); font-size: 13px; }

  :global(html:not([data-battle-view]) .be-form) { display: flex; flex-direction: column; gap: 8px; }
  :global(html:not([data-battle-view]) .be-f) { display: flex; flex-direction: column; gap: 4px; color: var(--ui-text-muted); font-size: 13px; }
  :global(html:not([data-battle-view]) body .be-hub .be-room .name-input) { width: 100%; min-height: 44px; box-sizing: border-box; font-size: 16px; }
  :global(html:not([data-battle-view]) .be-chks) { display: flex; flex-wrap: wrap; gap: 0 18px; }
  :global(html:not([data-battle-view]) .be-chks label) { display: inline-flex; align-items: center; gap: 8px; min-height: 40px; color: var(--ui-text); font-size: 14px; cursor: pointer; }
  :global(html:not([data-battle-view]) .be-chks input) { width: 18px; height: 18px; margin: 0; accent-color: var(--ui-accent); }
  :global(html:not([data-battle-view]) .be-code) { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; margin: 0; }
  :global(html:not([data-battle-view]) body .be-hub .be-room .code-input) { max-width: none; }
  :global(html:not([data-battle-view]) body .be-hub .be-room .code-input::placeholder) { letter-spacing: normal; }
  :global(html:not([data-battle-view]) .be-fold) { display: none; margin-left: auto; width: 44px; height: 44px; border: 0; background: none; color: var(--ui-text); font-size: 16px; cursor: pointer; }

  :global(html:not([data-battle-view]) .be-rooms) { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr)); gap: 8px; }
  :global(html:not([data-battle-view]) .be-rooms > li) { display: flex; align-items: center; gap: 10px; min-width: 0; padding: 8px 8px 8px 12px; border-radius: 11px; border-left: 3px solid transparent; background: var(--ui-bg); }
  :global(html:not([data-battle-view]) .be-rooms > li.practice) { border-left-color: #d9992b; }
  :global(html:not([data-battle-view]) .be-rooms > li.full) { border-left-color: #2b9fb8; }
  :global(html:not([data-battle-view]) .be-r-t) { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
  :global(html:not([data-battle-view]) .be-r-t b) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 15px; color: var(--ui-text); }
  :global(html:not([data-battle-view]) .be-r-s) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; color: var(--ui-text-muted); }
  :global(html:not([data-battle-view]) .be-r-s.be-arch) {
    align-self: flex-start; max-width: 100%; box-sizing: border-box;
    padding: 2px 8px; border-radius: 6px; font-weight: 600;
    background: var(--ui-accent-soft); color: var(--ui-text);
  }
  :global(html:not([data-battle-view]) body .lobby .be-rooms .or-prof-link) { color: inherit; font-weight: inherit; }
  :global(html:not([data-battle-view]) body .be-hub .be-rooms > li > button) { flex: none; min-width: 60px; min-height: 44px; margin: 0; padding: 6px 14px; font-size: 15px; font-weight: 700; }
  :global(html:not([data-battle-view]) body .lobby .be-more.be-more) { display: none; width: 100%; min-height: 44px; margin: 10px 0 0; font-weight: 700; }

  :global(html:not([data-battle-view]) body .be-hub .my-old-rooms) { margin: 0 0 16px; border-radius: 14px; }
  :global(html:not([data-battle-view]) body .be-hub .replay-list li) { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 12px; border: 0; border-radius: 11px; background: var(--ui-bg); }
  :global(html:not([data-battle-view]) body .be-hub .replay-list li > :not(.replay-actions)) { flex: 1 1 100%; min-width: 0; }
  :global(html:not([data-battle-view]) body .be-hub .replay-actions button) { min-height: 40px; }

  /* 錦標賽頁的卡片、分頁、聊天室：跟另外兩個分頁同一套顏色與圓角 */
  :global(html:not([data-battle-view]) body main.lobby.tourn-lobby.tourn-lobby.tourn-lobby :is(.tourn-event, .tourn-chat, .tourn-bracket, .tourn-hof)) { background: var(--ui-bg-elev); border: 1px solid var(--ui-border); border-radius: 14px; }
  :global(html:not([data-battle-view]) body main.lobby.tourn-lobby.tourn-lobby.tourn-lobby :is(.tourn-chat-head, .tourn-chat-input)) { background: transparent; border-color: var(--ui-border); }
  :global(html:not([data-battle-view]) body main.lobby.tourn-lobby.tourn-lobby.tourn-lobby .tourn-tabs) { gap: 4px; padding: 4px; border-radius: 12px; background: var(--ui-bg-sunken); border: 1px solid var(--ui-border); }
  :global(html:not([data-battle-view]) body main.lobby.tourn-lobby.tourn-lobby.tourn-lobby .tourn-tab.tourn-tab) { min-height: 44px; border: 0; border-radius: 9px; background: transparent; color: var(--ui-text-muted); }
  :global(html:not([data-battle-view]) body main.lobby.tourn-lobby.tourn-lobby.tourn-lobby .tourn-tab.tourn-tab.active) { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }
  :global(html:not([data-battle-view]) body main.lobby.tourn-lobby.tourn-lobby.tourn-lobby .be-reg) { display: block; width: auto; min-width: 130px; min-height: 44px; margin: 6px 0 2px auto; }
  :global(html:not([data-battle-view])[data-ui-wide] body main.lobby.tourn-lobby.tourn-lobby.tourn-lobby .be-reg) { margin-top: -40px; }

  /* 手機、平板直向 */
  :global(html:not([data-battle-view]):not([data-ui-wide]) .be-cards) { grid-template-columns: minmax(0, 1fr); gap: 10px; margin-bottom: 10px; }
  :global(html:not([data-battle-view]):not([data-ui-wide]) body .lobby .be-card.be-card) { padding: 12px 14px; }
  :global(html:not([data-battle-view]):not([data-ui-wide]) body .lobby > :is(.be-card), html:not([data-battle-view]):not([data-ui-wide]) body .lobby > div > .be-card) { margin-bottom: 10px; }
  :global(html:not([data-battle-view]):not([data-ui-wide]) body .lobby .be-cards > .be-card.be-card h2) { font-size: 18px; }
  /* 手機：標題和按鈕同一排（放不下才換行） */
  :global(html:not([data-battle-view]):not([data-ui-wide]) body .lobby .be-cards > .be-card.be-card) { flex-direction: row; flex-wrap: wrap; align-items: center; }
  :global(html:not([data-battle-view]):not([data-ui-wide]) body .lobby .be-cards > .be-card.be-card > *) { flex: 1 1 100%; min-width: 0; }
  :global(html:not([data-battle-view]):not([data-ui-wide]) body .lobby .be-cards > .be-card:not(.open) > h2) { flex: 1 1 auto; }
  :global(html:not([data-battle-view]):not([data-ui-wide]) body .lobby .be-cards > .be-card:not(.open) > .be-btns) { order: 1; flex: 0 1 auto; margin: 0; grid-auto-columns: auto; }
  :global(html:not([data-battle-view]):not([data-ui-wide]) body .lobby .be-cards > .be-card:not(.open) > :not(h2):not(.be-btns)) { order: 2; }
  :global(html:not([data-battle-view]):not([data-ui-wide]) body .be-hub .be-ai > .be-btns > .btn-primary) { order: 1; }
  :global(html:not([data-battle-view]):not([data-ui-wide]) .be-room:not(.open) .be-form) { display: none; }
  :global(html:not([data-battle-view]):not([data-ui-wide]) .be-fold) { display: block; }
  :global(html:not([data-battle-view]):not([data-ui-wide]) .be-playing:not(.all) > li:nth-child(n + 7)) { display: none; }
  :global(html:not([data-battle-view]):not([data-ui-wide]) body .lobby .be-more.be-more) { display: block; }
</style>
