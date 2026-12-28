import type { CardColor, GamePhase, LogEntry } from '@last-card/engine';
import type { Dict } from '@/lib/i18n';
import type { SoundName } from '@/lib/sound';

export type NoticeTone = 'turn' | 'danger' | 'info';

/**
 * Where a notice shows: the big banner (elimination only), the hint pill's transient line
 * (`pillText`), or nowhere (state notices the pill already shows; only the sound/vibration fire).
 */
export type NoticeChannel = 'banner' | 'pill' | 'none';

export interface Notice {
  /** Stable case name; the caller pairs it with a counter so a repeat still remounts. */
  kind: string;
  tone: NoticeTone;
  channel: NoticeChannel;
  title: string;
  body: string;
  /** One-line text for the pill when channel is 'pill', else ''. */
  pillText: string;
  /** Stays until dismissed (elimination). */
  persistent: boolean;
  /** Screen readers interrupt for it (elimination). */
  assertive: boolean;
  sound: SoundName | null;
}

export interface NoticeSeat { id: string; name: string; status: 'active' | 'out'; isAudience: boolean }

/** What the notice rules read from the game; the caller builds one per render. */
export interface NoticeSnapshot {
  phase: GamePhase;
  paused: boolean;
  turnId: string;
  pendingTotal: number;
  pendingUntilColor: CardColor | null;
  duel: { challengerId: string; opponentId: string } | null;
  bombPending: string[];
  /** A swap waiting for its target's answer. */
  swap: { actorId: string; targetId: string } | null;
  /** Body of the plain "your turn" notice (the hint text). */
  turnBody: string;
  /** Cards a player may hold before being knocked out. */
  handLimit: number;
  seats: NoticeSeat[];
  log: LogEntry[];
}

const ACTIONABLE: ReadonlySet<GamePhase> = new Set<GamePhase>(['playing', 'duel', 'bombResponse', 'targetResponse']);

const find = (s: NoticeSnapshot, id: string): NoticeSeat | undefined => s.seats.find((x) => x.id === id);

function isActive(s: NoticeSnapshot, myId: string): boolean {
  const me = find(s, myId);
  return me !== undefined && !me.isAudience && me.status === 'active';
}

function myActionable(s: NoticeSnapshot, myId: string): boolean {
  return isActive(s, myId) && !s.paused && s.turnId === myId && ACTIONABLE.has(s.phase);
}

function make(kind: string, tone: NoticeTone, title: string, body: string, extra: Partial<Notice> = {}): Notice {
  return { kind, tone, channel: 'none', title, body, pillText: '', persistent: false, assertive: false, sound: null, ...extra };
}

/** An event line for the pill's transient text. */
function pillNotice(kind: string, title: string, body: string, pillText: string): Notice {
  return make(kind, 'info', title, body, { channel: 'pill', pillText });
}

/** Log lines written since `prev`, oldest first. */
function newEntries(prev: NoticeSnapshot | null, next: NoticeSnapshot): LogEntry[] {
  const last = prev === null ? -1 : (prev.log.at(-1)?.seq ?? -1);
  return next.log.filter((e) => e.seq > last);
}

/** A consequence line aimed at me: the text prefix tells which card did it (set in engine effects.ts). */
function doneToMe(entries: LogEntry[], myId: string, t: Dict): Notice | null {
  const n = t.game.notice;
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i];
    if (e.kind === 'skip' && e.actorId === myId) return pillNotice('skipped', n.skippedTitle, n.skippedPlain, n.skippedTitle);
    if (!e.detail || e.targetId !== myId || e.actorId === myId) continue;
    const who = e.actorName;
    if (e.text.startsWith('skips ')) return pillNotice('skipped', n.skippedTitle, n.skippedBy(who), n.skippedBy(who));
    if (e.text.startsWith('swapped hands')) return pillNotice('swapped', n.swapTitle, n.swapBody(who), n.swapBody(who));
    if (e.text.startsWith('took a random card')) return pillNotice('stolen', n.stealTitle, n.stealBody(who), n.stealBody(who));
    if (e.text.startsWith('gave a card')) return pillNotice('gifted', n.giftTitle, n.giftBody(who), n.giftBody(who));
    if (e.text.startsWith('peeked at')) return pillNotice('peeked', n.eyeTitle, n.eyeBody(who), n.eyeBody(who));
  }
  return null;
}

function otherOutNotice(name: string, limit: number, t: Dict): Notice {
  const n = t.game.notice;
  return pillNotice('otherOut', n.otherOutTitle(name), n.otherOutBody(limit), n.otherOutTitle(name));
}

/** The notice to show for the change prev -> next, or null. Fires on transitions only. */
export function noticeFor(prev: NoticeSnapshot | null, next: NoticeSnapshot, myId: string, t: Dict): Notice | null {
  const n = t.game.notice;
  const me = find(next, myId);
  if (me === undefined || next.phase === 'gameOver') return null;
  const entries = newEntries(prev, next);
  const prevMe = prev === null ? undefined : find(prev, myId);

  // 1. I was just eliminated.
  const wasOut = prevMe === undefined || prevMe.status === 'out';
  const eliminatedNow = prev !== null && !me.isAudience && !wasOut &&
    (me.status === 'out' || entries.some((e) => e.kind === 'eliminate' && e.actorId === myId));
  if (eliminatedNow) {
    return make('eliminated', 'danger', n.eliminatedTitle, n.eliminatedBody(next.handLimit), { channel: 'banner', persistent: true, assertive: true });
  }

  // 8. Another player went out (spectators and eliminated players see only this).
  const otherOut = entries.findLast((e) => e.kind === 'eliminate' && e.actorId !== myId);
  if (!isActive(next, myId)) {
    return prev !== null && otherOut ? otherOutNotice(otherOut.actorName, next.handLimit, t) : null;
  }

  // Over the limit before my first card: a new hand instead of going out (RD26).
  if (prev !== null && entries.some((e) => e.actorId === myId && e.text.startsWith('overloaded'))) {
    return pillNotice('secondChance', n.secondChanceTitle, n.secondChanceBody(next.handLimit), n.secondChancePill);
  }

  if (prev !== null) {
    // 3. Bomb waiting on me.
    const bombNow = next.phase === 'bombResponse' && next.bombPending.includes(myId);
    if (bombNow && !(prev.phase === 'bombResponse' && prev.bombPending.includes(myId))) {
      return make('bomb', 'danger', n.bombTitle, n.bombBody);
    }
    // Someone wants to swap hands with me.
    if (next.swap?.targetId === myId && prev.swap?.targetId !== myId) {
      return make('swapAsk', 'danger', n.swapAskTitle(find(next, next.swap.actorId)?.name ?? '?'), n.swapAskBody);
    }
    // 4. A duel against me just began.
    if (next.duel !== null && next.duel.opponentId === myId &&
      (prev.duel === null || prev.duel.opponentId !== myId || prev.duel.challengerId !== next.duel.challengerId)) {
      return make('duel', 'danger', n.duelTitle(find(next, next.duel.challengerId)?.name ?? '?'), n.duelBody);
    }
    const mineNow = myActionable(next, myId) && next.phase === 'playing';
    const mineBefore = myActionable(prev, myId) && prev.phase === 'playing';
    // 5. A draw stack just landed on me, or grew while I held the turn.
    if (mineNow && next.pendingTotal > 0 && (!mineBefore || prev.pendingTotal !== next.pendingTotal)) {
      return make('stack', 'danger', n.stackTitle(next.pendingTotal), n.stackBody(next.pendingTotal));
    }
    // 6. A draw-until-colour threat just landed on me.
    const color = next.pendingUntilColor;
    if (mineNow && color !== null && (!mineBefore || prev.pendingUntilColor !== color)) {
      return make('until', 'danger', n.untilTitle(t.colors[color]), n.untilBody);
    }
    // 7. Something was done to me.
    const done = doneToMe(entries, myId, t);
    if (done) return done;
    if (otherOut) return otherOutNotice(otherOut.actorName, next.handLimit, t);
  }

  // 9. My turn just began (also on the very first snapshot).
  if (myActionable(next, myId) && (prev === null || !myActionable(prev, myId))) {
    return make('turn', 'turn', n.turnTitle, next.turnBody, { sound: 'turn' });
  }
  return null;
}
