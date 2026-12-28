import type { Card, CardColor } from '@last-card/engine';
import type { PublicState } from '@/lib/hooks/useRoom';

export type Hint =
  | { kind: 'match'; top: Card; color: CardColor }
  | { kind: 'locked'; color: CardColor }
  /** `minValue`: the smallest draw card that can still stack (pending.topValue). */
  | { kind: 'stack'; total: number; blackOnly: boolean; minValue: number }
  | { kind: 'until'; color: CardColor }
  | { kind: 'duel' }
  | { kind: 'bomb' }
  | { kind: 'swap' }
  | { kind: 'pickColor'; top: Card } // set by the caller while the colour picker is open
  | { kind: 'waiting'; who: HintWho } // someone else holds the turn
  | { kind: 'info'; text: string }; // transient one-off message (shown ~2.6s)

export interface HintWho { id: string; name: string; photoUrl?: string }

export type HintState = Pick<PublicState, 'phase' | 'discardTop' | 'currentColor' | 'colorLocked' | 'pending' | 'pendingUntil'>;

/** What the player must do now. Priority: bomb / swap > duel > stack > until > locked > match. */
export function hintFor(pub: HintState): Hint {
  if (pub.phase === 'bombResponse') return { kind: 'bomb' };
  if (pub.phase === 'targetResponse') return { kind: 'swap' };
  if (pub.phase === 'duel') return { kind: 'duel' };
  if (pub.pending) {
    return { kind: 'stack', total: pub.pending.total, blackOnly: pub.pending.source === 'blackDraw', minValue: pub.pending.topValue };
  }
  if (pub.pendingUntil) return { kind: 'until', color: pub.pendingUntil.color };
  if (pub.colorLocked) return { kind: 'locked', color: pub.currentColor };
  return { kind: 'match', top: pub.discardTop, color: pub.currentColor };
}

export interface PillContext {
  myTurn: boolean;
  /** Whoever holds the turn (shown while I am waiting). */
  active: HintWho;
  info: string | null;
  /** Top card while my colour picker is open, else null. */
  pickColorTop: Card | null;
}

/** What the pill shows: colour picker > transient info > waiting on someone else > the state hint. */
export function pillHintFor(pub: HintState, ctx: PillContext): Hint {
  if (ctx.pickColorTop !== null) return { kind: 'pickColor', top: ctx.pickColorTop };
  if (ctx.info !== null) return { kind: 'info', text: ctx.info };
  if (!ctx.myTurn) return { kind: 'waiting', who: ctx.active };
  return hintFor(pub);
}

/** Changes whenever the pill's visible state changes; the pill bounces on it. */
export function hintKey(hint: Hint): string {
  switch (hint.kind) {
    case 'match': return `match:${hint.top.id}:${hint.color}`;
    case 'locked': return `locked:${hint.color}`;
    case 'stack': return `stack:${hint.total}:${hint.minValue}:${hint.blackOnly}`;
    case 'until': return `until:${hint.color}`;
    case 'pickColor': return `pickColor:${hint.top.id}`;
    case 'waiting': return `waiting:${hint.who.id}`;
    case 'info': return `info:${hint.text}`;
    case 'duel':
    case 'swap':
    case 'bomb': return hint.kind;
  }
}
