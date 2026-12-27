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
export const REVEAL_CARD_W = 40;
/** Most cards drawn in one bubble; a bigger draw ends in a "+N" tile. */
const REVEAL_MAX = 24;
const MAX_COLS = { compact: 10, wide: 8 };

export interface RevealGrid { cols: number; rows: number; shown: number; hidden: number }

/** Rows of drawn cards. Wide: one row up to 6, two up to 12, then full rows. Phones have little height: up to 10 overlapped in a row. */
export function revealGrid(n: number, compact: boolean): RevealGrid {
  // The "+N" tile takes a card's place, so the grid itself stays within REVEAL_MAX tiles.
  const shown = n > REVEAL_MAX ? REVEAL_MAX - 1 : n;
  const tiles = Math.min(n, REVEAL_MAX);
  const cols = compact ? Math.ceil(tiles / Math.ceil(tiles / MAX_COLS.compact))
    : tiles <= 6 ? tiles : tiles <= 12 ? Math.ceil(tiles / 2) : MAX_COLS.wide;
  return { cols, rows: Math.ceil(tiles / cols), shown, hidden: n - shown };
}

/** Horizontal step between cards of one row: side by side, or overlapped when the row is wider than `maxW`. */
export function revealStep(cols: number, maxW: number): number {
  return cols <= 1 ? REVEAL_CELL.w : Math.min(REVEAL_CELL.w, (maxW - REVEAL_CARD_W) / (cols - 1));
}

interface PlacementInput {
  /** Seat centre in the table box. */
  seat: { x: number; y: number };
  bubble: { w: number; h: number };
  boxW: number;
  compact: boolean;
  /** Phones: where the free felt under the tray starts, in the table box. */
  trayBottom: number;
}

/** Bubble offsets from the seat centre: `x` to its left edge, `y` to its top edge. */
export interface RevealPlacement { x: number; y: number; side: 'above' | 'beside' | 'below' | 'under-tray' }

const EDGE = 8;
/** Clear distance from the seat centre to the bubble, past the card fan, avatar and name. */
const CLEAR = { up: 88, down: 84, across: 98 };

/**
 * Above the seat; when the table's top edge is in the way, beside it, or below it where the sides are too narrow.
 * On phones every seat is close to the tray, so the bubble goes to the free felt under it instead (it names the player).
 */
export function placeReveal({ seat, bubble, boxW, compact, trayBottom }: PlacementInput): RevealPlacement {
  if (compact) return { x: (boxW - bubble.w) / 2 - seat.x, y: trayBottom - seat.y, side: 'under-tray' };
  const clear = CLEAR;
  const centred = Math.max(EDGE, Math.min(seat.x - bubble.w / 2, boxW - EDGE - bubble.w)) - seat.x;
  if (seat.y - clear.up - bubble.h >= EDGE) return { x: centred, y: -clear.up - bubble.h, side: 'above' };
  const top = Math.max(EDGE, seat.y - bubble.h / 2) - seat.y;
  if (seat.x + clear.across + bubble.w <= boxW - EDGE) return { x: clear.across, y: top, side: 'beside' };
  if (seat.x - clear.across - bubble.w >= EDGE) return { x: -clear.across - bubble.w, y: top, side: 'beside' };
  // A low seat: below would run off the bottom, so rest against the top edge instead.
  if (seat.y > clear.down + bubble.h / 2) return { x: centred, y: EDGE - seat.y, side: 'above' };
  return { x: centred, y: clear.down, side: 'below' };
}
