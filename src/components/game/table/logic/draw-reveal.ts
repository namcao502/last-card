import type { Card, LogEntry } from '@last-card/engine';

/** One player's penalty draw, shown face up to the whole table. */
export interface DrawReveal {
  seq: number;
  playerId: string;
  playerName: string;
  cards: Card[];
}

/** How long a reveal stays over the drawer's seat. */
export const REVEAL_HOLD_MS = 5000;

/** Penalty draws logged after `lastSeq`, oldest first. Only the engine's penalty draws carry `cards`. */
export function newDrawReveals(log: readonly LogEntry[], lastSeq: number): DrawReveal[] {
  return log
    .filter((e) => e.seq > lastSeq && (e.kind === 'draw' || e.detail === true) && Array.isArray(e.cards) && e.cards.length > 0)
    .map((e) => ({ seq: e.seq, playerId: e.actorId, playerName: e.actorName, cards: e.cards as Card[] }));
}
