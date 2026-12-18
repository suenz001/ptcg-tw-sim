/**
 * ⭐v6.734 私聊「第一次打開要動態載入模組」的競態收斂（sol 審查 P2-3；v6.732 以前就存在）。
 *
 * 問題：第一次按 💬 時要 await 三個動態模組；載入期間玩家關掉好友面板、離開頁面、進牌桌或換帳號，
 *   原本的 openDm 在 await 回來之後照樣 open ⇒ 面板已經不在畫面上，私訊輪詢卻在背景開始跑（違反「好友零輪詢」）。
 * 解法：每次 open／close 都推進一個代次；await 回來後重驗三件事，任何一件不成立就不 open：
 *   ① 代次沒變（期間沒有 close、也沒有更新的 open）
 *   ② gate().open 仍為真（好友面板確實還在畫面上）
 *   ③ gate().uid 與按下當時相同（沒有換帳號、沒有登出）
 * 載入失敗時錯誤照樣丟出（讓 layout 的「模組下載失敗就自動重新整理」接得到），下次再按會重新載入。
 * 本模組不 import 任何東西（零請求、可在 node 直接測）。
 */
export interface DmSessionLike {
  open(fid: string, nick: string): void;
  close(): void;
}
export interface DmOpenerGate { open: boolean; uid: string | null }
export interface DmOpener<S extends DmSessionLike> {
  open(fid: string, nick: string): Promise<boolean>;
  close(): void;
  readonly session: S | null;
}

export function createDmOpener<S extends DmSessionLike>(deps: {
  /** 動態載入模組並建立 session（成功後只會呼叫一次） */
  load: () => Promise<S>;
  /** 此刻好友面板是否在畫面上、目前帳號 uid */
  gate: () => DmOpenerGate;
}): DmOpener<S> {
  let sess: S | null = null;
  let loading: Promise<S> | null = null;
  let gen = 0;
  async function open(fid: string, nick: string): Promise<boolean> {
    const g = ++gen;
    const at = deps.gate();
    if (!at.open || !at.uid) return false;
    if (!sess) {
      try {
        if (!loading) loading = deps.load();
        const s = await loading;
        sess = s;
      } finally {
        loading = null;
      }
      // ⚠（v6.734 複審 P3）載入失敗不可以吞掉：新版部署後舊分頁的模組檔已不存在 ⇒ 要讓錯誤一路丟出去，
      //   layout（v5.968）的 unhandledrejection 才接得到、自動重新整理拿新版；下次再按會重新載入（loading 已清掉）。
    }
    // await 回來（或本來就載好）後重驗：期間被關掉／換帳號／有更新的 open ⇒ 不啟動輪詢
    if (g !== gen) return false;
    const now = deps.gate();
    if (!now.open || now.uid !== at.uid) return false;
    sess.open(fid, nick);
    return true;
  }
  function close(): void {
    gen++;
    sess?.close();
  }
  return { open, close, get session() { return sess; } };
}
