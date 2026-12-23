import { canStackDraw, canRecycleOnStack, canRecycleOffStack, isBlack, isPlayable, CARD_TRAITS, type Card, type CardColor } from '@last-card/engine';
import type { PublicState } from '@/lib/hooks/useRoom';
import { CARD_COLORS } from '@/lib/constants';
import type { PileEntry } from '../Tray';

export const WILD_COLORS: CardColor[] = ['red', 'green', 'blue', 'yellow'];
export const ACTIONABLE_PHASES = ['playing', 'duel', 'bombResponse'];
export const DISCARD_PILE_MAX = 10;   // how many recently-played cards to keep fanned on the board

/** A play awaiting extra input (color / target / gift / minus discards). `effective` is the card
 *  whose inputs we collect - the copied card for a recycle, otherwise the lead itself. */
export interface PlayDraft {
  cardIds: string[];
  lead: Card;
  effective: Card;
  chosenColor?: CardColor;
  targetId?: string;
  minusDiscardIds?: string[];
}

/** Hand display order: group by color (red -> green -> blue -> yellow -> black), then value
 *  ascending (value-less specials sort last within a color), with kind as a stable tiebreak. */
const HAND_COLOR_RANK: Record<CardColor, number> = { red: 0, green: 1, blue: 2, yellow: 3, white: 4, black: 5 };
export function compareHand(a: Card, b: Card): number {
  return (HAND_COLOR_RANK[a.color] - HAND_COLOR_RANK[b.color])
    || ((a.value ?? 99) - (b.value ?? 99))
    || a.kind.localeCompare(b.kind);
}

/** Whether a single card is a legal lead/response given the current public state. */
export function isCardPlayable(c: Card, pub: PublicState, drawnPlayableCardId: string | null): boolean {
  if (drawnPlayableCardId) return c.id === drawnPlayableCardId; // after a draw, only the drawn card may be played
  if (pub.phase === 'bombResponse') return CARD_TRAITS[c.kind].ownMove;
  if (pub.pendingUntil) return c.kind === 'drawUntilColor' || c.kind === 'recycle'; // bounce a draw-until-color threat
  if (pub.pending) {
    if (c.kind === 'recycle') return canRecycleOnStack(pub.pending, pub.recycleCopies); // copies the stack card on top
    return canStackDraw(pub.pending, c) || CARD_TRAITS[c.kind].stackOnly || CARD_TRAITS[c.kind].ownMove;
  }
  // A recycle needs a real card to copy: not the lone opener, nor a stack-only card left after a stack was drawn.
  if (c.kind === 'recycle' && !canRecycleOffStack(pub.recycleCopies)) return false;
  // Play-again: the next card must keep the current color (engine 'mustContinueColor').
  if (pub.goAgain && !isBlack(c) && c.color !== pub.currentColor && c.kind !== 'playAgain') return false;
  return isPlayable(c, pub.discardTop, pub.currentColor, pub.colorLocked);
}

export function colorHex(c: CardColor): string {
  return CARD_COLORS[c];
}
export function seatName(seats: { id: string; name: string }[], id: string): string {
  return seats.find((s) => s.id === id)?.name ?? id;
}
/** Deterministic small scatter (rotation + offset) for a discarded card, keyed by its id so the
 *  pile stays put across re-renders. Kept small so the stack reads as a neat pile, not a mess. */
export function scatter(id: string): { rot: number; dx: number; dy: number } {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return { rot: ((h >>> 0) % 13) - 6, dx: ((h >>> 4) % 7) - 3, dy: ((h >>> 8) % 7) - 3 };
}

/** Pose per pile entry: the newest group (2+ cards) fans out sideways, everything else is scattered. */
export function pilePose(pile: PileEntry[], spread = 18): { x: number; y: number; rotate: number }[] {
  const newest = pile.length === 0 ? null : pile[pile.length - 1].group;
  const members = newest === null ? [] : pile.filter((e) => e.group === newest);
  const m = members.length;
  return pile.map((entry) => {
    const j = m < 2 ? -1 : members.indexOf(entry);
    if (j < 0) {
      const s = scatter(entry.card.id);
      return { x: s.dx, y: s.dy, rotate: s.rot };
    }
    const off = j - (m - 1) / 2;
    return { x: off * spread, y: Math.abs(off) * 3, rotate: off * 8 };
  });
}
