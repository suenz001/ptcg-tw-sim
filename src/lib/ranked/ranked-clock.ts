/**
 * ⭐v6.745 積分賽個人總時數計時（站長 2026-12-21：「時間用完，錦標賽：每半回合 30 秒，到了自動收尾」）。純函式，守衛直接實跑。
 *
 *   ・計時規則與錦標賽同一份（tournament/player-clock.ts）：每人一份總額度，輪到誰操作就扣誰的；用完後每半回合 30 秒，到時自動收尾。
 *   ・錦標賽由伺服器執行；積分賽的引擎在雙方瀏覽器 ⇒ 計時狀態放在盤面（GameState.rankedClock），跟著每一手推送走，
 *     不新增任何請求、伺服器也不必算（Rule 92）。時間一律用遊戲時鐘（同步過的伺服器時間，gameClockNow）。
 *   ・分鐘數由伺服器在配對當下決定並記在配對上，開局登記（/api/ranked/bind，原本就會發）時帶回來 ⇒ 管理員中途改設定不影響進行中的對局。
 *   ・到時由當事人自己的瀏覽器收尾；他的分頁不在（關掉、手機鎖屏）⇒ 對手的瀏覽器在 RANKED_PROXY_GRACE_MS 之後代為收尾。
 */
import type { GameState } from '../game/types';
import type { Seat } from '../game/modal-slots';
import { actionResponsibility, actionTurnKey } from '../game/action-responsibility';
import { autoStepCount } from '../game/auto-step';
import { advancePlayerClock, projectPlayerClock, QUICK_TURN_MS, type PlayerClockPolicy, type PlayerClockState } from '../tournament/player-clock';

/** 對手代為收尾前多等的時間：當事人自己的收尾（或最後一刻的操作）還在路上時不搶。 */
export const RANKED_PROXY_GRACE_MS = 20_000;
export const RANKED_AUTO_LOG = '⏱ 個人操作時間已到，電腦完成必要收尾動作。';

export function parseRankedClockMinutes(v: unknown): number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 120 ? v : 0;
}
const policyOf = (minutes: number): PlayerClockPolicy => ({ enabled: true, minutes, epoch: 1, changedAt: 1 });
const pair = (a: unknown, ok: (x: unknown) => boolean): boolean => Array.isArray(a) && a.length === 2 && a.every(ok);
const num = (x: unknown): boolean => typeof x === 'number' && Number.isFinite(x) && x >= 0;
const bool = (x: unknown): boolean => typeof x === 'boolean';

/** 盤面上帶的計時狀態（形狀不對、或不是這一局的 ⇒ 當作沒有）。 */
function stored(g: GameState): PlayerClockState | null {
  const c = g.rankedClock;
  if (!c || c.gameStart !== (g.gameStartTime ?? 0) || !parseRankedClockMinutes(c.minutes) || !num(c.at) || typeof c.turnKey !== 'string'
    || !Array.isArray(c.actors) || !c.actors.every((s) => s === 0 || s === 1)
    || !pair(c.spent, num) || !pair(c.quickLeft, num) || !pair(c.quick, bool) || !pair(c.stalled, bool)) return null;
  return c;
}

/** 這一局有沒有計時：伺服器給的分鐘數，或盤面上已經有計時（換裝置回到房間時）。 */
export function rankedClockMinutes(g: GameState | null | undefined, minutes: number): number {
  if (!g || g.phase !== 'playing') return 0;
  return parseRankedClockMinutes(minutes) || stored(g)?.minutes || 0;
}

/**
 * 這個盤面的計時基準（尚未投影到現在）。沒有計時 ⇒ null。
 *   盤面沒帶（剛開始、或登記回應比第一手晚到）⇒ 從這個回合的開始時間起算。
 *   盤面往前走了、計時卻沒跟上（對手是不認得計時的舊版網頁）⇒ 用這個回合的開始時間補結算，不把他的時間算給我。
 */
export function rankedClockBase(g: GameState, minutes: number, now: number): PlayerClockState | null {
  const min = rankedClockMinutes(g, minutes);
  if (!min) return null;
  const turnStart = Math.min(now, g.currentTurnStartTime ?? now);
  const old = stored(g);
  if (!old) return advancePlayerClock(null, g, policyOf(min), turnStart);
  const c: PlayerClockState = old.minutes === min ? old : { ...old, minutes: min };
  if (c.turnKey !== actionTurnKey(g)) return advancePlayerClock(c, g, policyOf(min), Math.max(c.at, turnStart));
  const who = actionResponsibility(g);
  if (who.length !== c.actors.length || who.some((s) => !c.actors.includes(s))) return advancePlayerClock(c, g, policyOf(min), c.at);
  return c;
}

/** 畫面顯示用：投影到現在。 */
export function rankedClockView(g: GameState, minutes: number, now: number): PlayerClockState | null {
  const c = rankedClockBase(g, minutes, now);
  return c ? projectPlayerClock(c, now) : null;
}

/** 這個座位的收尾時刻（毫秒時間戳）；現在不是他要操作 ⇒ null。 */
export function rankedClockDueAt(c: PlayerClockState, seat: Seat): number | null {
  if (!c.actors.includes(seat)) return null;
  return c.at + (c.quick[seat] ? c.quickLeft[seat] : Math.max(0, c.minutes * 60_000 - c.spent[seat]) + QUICK_TURN_MS);
}

/** ⭐v6.751 對手連續這麼多個自己的回合都由電腦收尾 ⇒ 當作已經離開，對手的瀏覽器可以宣告棄權獲勝（站長 2026-12-22 同意）。 */
export const RANKED_AWAY_TURNS = 3;
/** 已經當作離開時，這個回合再等這麼久沒動靜就出現宣告鈕（剛好回來的人還有時間操作一手）。 */
export const RANKED_AWAY_WAIT_MS = 15_000;
type RankedClock = NonNullable<GameState['rankedClock']>;
function idleOf(c: GameState['rankedClock']): NonNullable<RankedClock['idle']> {
  const i = c?.idle;
  return i && pair(i.run, num) && pair(i.key, (x) => typeof x === 'string') ? { run: [...i.run], key: [...i.key] } : { run: [0, 0], key: ['', ''] };
}
/** 這個座位的回合鍵裡的回合數（自己的回合數每輪 +1）；不是這種鍵 ⇒ -1。 */
const turnOfKey = (key: string): number => { const n = Number(key.split(':')[1]); return key && Number.isInteger(n) ? n : -1; };
/**
 * 這個座位到目前為止「連續」幾個自己的回合都由電腦收尾（自己只要操作過一手就歸零）。
 *   最後一次收尾必須就是他最近的那個回合：中間有任何一個回合是自己結束的（對手是不會歸零的舊版網頁也一樣）⇒ 不算連續。
 */
export function rankedIdleRun(g: GameState | null | undefined, seat: Seat): number {
  if (!g) return 0;
  const i = idleOf(g.rankedClock), last = turnOfKey(i.key[seat]);
  return last >= 0 && last >= g.turn - 1 ? i.run[seat] : 0;
}
export function rankedSeatAway(g: GameState | null | undefined, seat: Seat): boolean { return !!g && g.phase === 'playing' && rankedIdleRun(g, seat) >= RANKED_AWAY_TURNS; }

/** 套用一手之後，把計時結算到現在並寫進新盤面。沒有計時、或對局已結束 ⇒ 原樣回傳。by：這一手是哪個座位的玩家自己操作的（連續代收尾次數歸零）。 */
export function stampRankedClock(prev: GameState, next: GameState, minutes: number, now: number, by?: Seat): GameState {
  if (next.phase !== 'playing') return next;
  const base = rankedClockBase(prev, minutes, now);
  const min = base?.minutes ?? parseRankedClockMinutes(minutes);
  if (!min) return next;
  const clock = advancePlayerClock(base, next, policyOf(min), Math.max(now, base?.at ?? now));
  if (!clock) return next;
  const out: RankedClock = clock;
  if ((by === 0 || by === 1) && out.idle) { const idle = idleOf(out); idle.run[by] = 0; idle.key[by] = ''; out.idle = idle; }
  return { ...next, rankedClock: out };
}

/** 自動收尾寫進房間的盤面：加一行紀錄、結算計時、收尾次數＋1（舊盤面從此蓋不掉它，見 auto-step.ts）。
 *  seat：替誰收尾。只有在他自己的回合才算進連續次數，同一個半回合分好幾步收尾只算一次。 */
export function sealRankedAuto(base: GameState, step: GameState, minutes: number, now: number, seat?: Seat): GameState {
  const next = stampRankedClock(base, { ...step, log: [...step.log, { turn: step.turn, playerIndex: null, timestamp: now, message: RANKED_AUTO_LOG }] }, minutes, now);
  const clock = next.rankedClock ?? rankedClockBase(base, minutes, now);
  if (!clock) return next;
  const idle = idleOf(base.rankedClock), key = actionTurnKey(base);
  if (seat !== undefined && base.activePlayerIndex === seat && idle.key[seat] !== key) { idle.run[seat] = turnOfKey(idle.key[seat]) === base.turn - 1 ? idle.run[seat] + 1 : 1; idle.key[seat] = key; }
  return { ...next, rankedClock: { ...clock, auto: autoStepCount(base) + 1, idle } };
}

/**
 * 現在該由「我的瀏覽器」替誰收尾。自己到時 ⇒ 自己；對手到時且過了緩衝 ⇒ 代對手（同一半回合已經代過一步 ⇒ 接續的步驟不必再等）。
 *   ⭐v6.748 stalled：這個盤面上電腦推不動的座位（各座位獨立）⇒ 略過，另一方該收尾的照常收尾（雙方同時有待辦、一方卡住時不可連累另一方）。
 */
export function rankedAutoSeat(g: GameState, minutes: number, now: number, mySeat: Seat, proxiedTurn: string, stalled: readonly [boolean, boolean] = [false, false]): Seat | null {
  const c = rankedClockBase(g, minutes, now);
  if (!c) return null;
  const mine = rankedClockDueAt(c, mySeat);
  if (mine !== null && now >= mine && !stalled[mySeat]) return mySeat;
  const opp = (1 - mySeat) as Seat;
  const his = rankedClockDueAt(c, opp);
  const grace = proxiedTurn === actionTurnKey(g) ? 0 : RANKED_PROXY_GRACE_MS;
  return his !== null && now >= his + grace && !stalled[opp] ? opp : null;
}

/**
 * 自動收尾的寫入條件（在房間寫入交易裡、對「伺服器當下的盤面」判斷）。
 *   代對手收尾：房間必須還是我算的那一份（對手剛好自己動了 ⇒ 不寫，絕不蓋掉他的操作）。
 *   自己的收尾：房間不可以比我新（我的上一手可能還沒送到，所以允許房間比我舊）。
 */
export function rankedAutoPushOk(cur: GameState | null | undefined, base: GameState, own: boolean): boolean {
  if (!cur || cur.id !== base.id || cur.phase !== 'playing' || autoStepCount(cur) !== autoStepCount(base)) return false;
  const a = cur.log?.length ?? 0, b = base.log?.length ?? 0;
  if (own && a < b) return true;
  return a === b && actionTurnKey(cur) === actionTurnKey(base)
    && (cur.pendingSelection?.token ?? null) === (base.pendingSelection?.token ?? null);
}
