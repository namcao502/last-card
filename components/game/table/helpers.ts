import { canStackDraw, isPlayable, classifySet, type Card, type CardColor, type CardKind } from '@last-card/engine';
import type { PublicState } from '@/lib/hooks/useRoom';
import { CARD_COLORS } from '@/lib/constants';

export const WILD_COLORS: CardColor[] = ['red', 'green', 'blue', 'yellow'];
export const TARGETED = new Set<CardKind>(['duel', 'eye', 'swap', 'steal', 'gift']);
export const ACTIONABLE_PHASES = ['playing', 'duel', 'bombResponse'];
export const DISCARD_PILE_MAX = 10;   // how many recently-played cards to keep fanned on the board

export const needsColor = (c: Card): boolean =>
  c.kind === 'wild' || c.kind === 'drawUntilColor' || c.kind === 'duel' || c.kind === 'bomb'
  || (c.kind === 'draw' && c.color === 'black');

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
const HAND_COLOR_RANK: Record<CardColor, number> = { red: 0, green: 1, blue: 2, yellow: 3, black: 4 };
export function compareHand(a: Card, b: Card): number {
  return (HAND_COLOR_RANK[a.color] - HAND_COLOR_RANK[b.color])
    || ((a.value ?? 99) - (b.value ?? 99))
    || a.kind.localeCompare(b.kind);
}

/** Whether a single card is a legal lead/response given the current public state. */
export function isCardPlayable(c: Card, pub: PublicState, drawnPlayableCardId: string | null): boolean {
  if (drawnPlayableCardId) return c.id === drawnPlayableCardId; // after a draw, only the drawn card may be played
  if (pub.phase === 'bombResponse') return c.kind === 'shield' || c.kind === 'counter';
  if (pub.pendingUntil) return c.kind === 'drawUntilColor' || c.kind === 'recycle'; // bounce a draw-until-color threat
  if (pub.pending) return canStackDraw(pub.pending, c) || c.kind === 'div' || c.kind === 'mult' || c.kind === 'shield' || c.kind === 'counter';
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
/** The card whose effect to describe under the hand: the lone selection, or the lead of a combo. */
export function describedCard(cards: Card[]): Card | null {
  if (cards.length === 0) return null;
  if (cards.length === 1) return cards[0];
  const res = classifySet(cards);
  return res.ok ? res.combo.lead : cards[cards.length - 1];
}
