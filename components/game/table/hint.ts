import type { Card, CardColor } from '@last-card/engine';
import type { PublicState } from '@/lib/hooks/useRoom';

export type Hint =
  | { kind: 'match'; top: Card; color: CardColor }
  | { kind: 'locked'; color: CardColor }
  | { kind: 'stack'; total: number; blackOnly: boolean }
  | { kind: 'until'; color: CardColor }
  | { kind: 'duel' }
  | { kind: 'bomb' }
  | { kind: 'pickColor'; top: Card }; // set by the caller while the colour picker is open

export type HintState = Pick<PublicState, 'phase' | 'discardTop' | 'currentColor' | 'colorLocked' | 'pending' | 'pendingUntil'>;

/** What the player must do now. Priority: bomb > duel > stack > until > locked > match. */
export function hintFor(pub: HintState): Hint {
  if (pub.phase === 'bombResponse') return { kind: 'bomb' };
  if (pub.phase === 'duel') return { kind: 'duel' };
  if (pub.pending) return { kind: 'stack', total: pub.pending.total, blackOnly: pub.pending.source === 'blackDraw' };
  if (pub.pendingUntil) return { kind: 'until', color: pub.pendingUntil.color };
  if (pub.colorLocked) return { kind: 'locked', color: pub.currentColor };
  return { kind: 'match', top: pub.discardTop, color: pub.currentColor };
}
