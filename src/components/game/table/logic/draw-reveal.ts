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

/** A small card (GameCard small, 40x56) plus the gap to the next one. */
export const REVEAL_CELL = { w: 45, h: 61 };
/** Most cards drawn in one bubble; a bigger draw ends in a "+N" tile. */
const REVEAL_MAX = 24;
const MAX_COLS = { compact: 6, wide: 8 };

export interface RevealGrid { cols: number; rows: number; shown: number; hidden: number }

/** Lays n cards out side by side, never overlapping: one row up to 6, two up to 12, then full-width rows. */
export function revealGrid(n: number, compact: boolean): RevealGrid {
  // The "+N" tile takes a card's place, so the grid itself stays within REVEAL_MAX tiles.
  const shown = n > REVEAL_MAX ? REVEAL_MAX - 1 : n;
  const tiles = Math.min(n, REVEAL_MAX);
  const cols = tiles <= 6 ? tiles : tiles <= 12 ? Math.ceil(tiles / 2) : compact ? MAX_COLS.compact : MAX_COLS.wide;
  return { cols, rows: Math.ceil(tiles / cols), shown, hidden: n - shown };
}

interface PlacementInput {
  /** Seat centre in the table box. */
  seat: { x: number; y: number };
  bubble: { w: number; h: number };
  boxW: number;
  compact: boolean;
}

/** Bubble offsets from the seat centre: `x` to its left edge, `y` to its top edge. */
export interface RevealPlacement { x: number; y: number; side: 'above' | 'beside' | 'below' }

const EDGE = 8;
/** Clear distance from the seat centre to the bubble, past the card fan, avatar and name. */
const CLEAR = { compact: { up: 70, down: 66, across: 64 }, wide: { up: 88, down: 84, across: 98 } };

/** Above the seat; when the table's top edge is in the way, beside it, or below it where the sides are too narrow. */
export function placeReveal({ seat, bubble, boxW, compact }: PlacementInput): RevealPlacement {
  const clear = compact ? CLEAR.compact : CLEAR.wide;
  const centred = Math.max(EDGE, Math.min(seat.x - bubble.w / 2, boxW - EDGE - bubble.w)) - seat.x;
  if (seat.y - clear.up - bubble.h >= EDGE) return { x: centred, y: -clear.up - bubble.h, side: 'above' };
  const top = Math.max(EDGE, seat.y - bubble.h / 2) - seat.y;
  if (seat.x + clear.across + bubble.w <= boxW - EDGE) return { x: clear.across, y: top, side: 'beside' };
  if (seat.x - clear.across - bubble.w >= EDGE) return { x: -clear.across - bubble.w, y: top, side: 'beside' };
  // A low seat on a tiny phone: below would run off the bottom, so rest against the top edge instead.
  if (seat.y > clear.down + bubble.h / 2) return { x: centred, y: EDGE - seat.y, side: 'above' };
  return { x: centred, y: clear.down, side: 'below' };
}
