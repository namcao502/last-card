import type { Card } from '@last-card/engine';

const isColoredNumber = (c: Card): boolean => c.kind === 'number' && c.color !== 'black' && c.value !== null;

/** Ids of the OTHER hand cards that form a valid multi-card set (pair / run / pairsRun / x2) with `card`. */
export function comboMates(hand: Card[], card: Card): string[] {
  if (card.kind === 'draw' || card.kind === 'mult') {
    const want = card.kind === 'draw' ? 'mult' : 'draw';
    return hand.filter((c) => c.id !== card.id && c.kind === want).map((c) => c.id);
  }
  if (!isColoredNumber(card)) return [];

  const sameColor = hand.filter((c) => isColoredNumber(c) && c.color === card.color);
  const values = new Set(sameColor.map((c) => c.value as number));
  const mine = card.value as number;

  // Walk the maximal consecutive chain of distinct values around the card.
  let lo = mine;
  let hi = mine;
  while (values.has(lo - 1)) lo--;
  while (values.has(hi + 1)) hi++;
  const inRun = hi - lo + 1 >= 3;

  return sameColor
    .filter((c) => {
      if (c.id === card.id) return false;
      const v = c.value as number;
      return v === mine || (inRun && v >= lo && v <= hi);
    })
    .map((c) => c.id);
}

/** Ids of playable cards that have at least one combo mate. */
export function comboStarters(hand: Card[], isPlayable: (c: Card) => boolean): string[] {
  return hand.filter((c) => isPlayable(c) && comboMates(hand, c).length !== 0).map((c) => c.id);
}
