import type { Card } from '@last-card/engine';

/** A play sent to the server but not yet reflected in the hand snapshot. */
export interface PendingPlay {
  cardIds: string[];
  cards: Card[];
}

/** Hand without the cards still in flight. */
export function visibleHand(hand: Card[], pending: PendingPlay | null): Card[] {
  if (!pending) return hand;
  return hand.filter((c) => !pending.cardIds.includes(c.id));
}

/** Settled once the server hand no longer holds any of the played ids. */
export function isPendingSettled(pending: PendingPlay, hand: Card[]): boolean {
  return !hand.some((c) => pending.cardIds.includes(c.id));
}
