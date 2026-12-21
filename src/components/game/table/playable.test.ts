import { describe, expect, it } from 'vitest';
import type { Card, CardColor } from '@last-card/engine';
import type { PublicState } from '@/lib/hooks/useRoom';
import { isCardPlayable } from './helpers';

const num = (id: string, color: CardColor, value: number): Card => ({ id, color, kind: 'number', value });

const pubWith = (top: Card, goAgain: boolean): PublicState => ({
  discardTop: top, currentColor: top.color, colorLocked: false, pending: null, pendingUntil: null,
  goAgain, phase: 'playing',
} as unknown as PublicState);

describe('isCardPlayable', () => {
  it('isCardPlayable_GoAgainRejectsAnotherColorSameValue', () => {
    const top = num('t', 'red', 5);
    expect(isCardPlayable(num('a', 'blue', 5), pubWith(top, true), null)).toBe(false);
  });

  it('isCardPlayable_GoAgainKeepsTheCurrentColor', () => {
    const top = num('t', 'red', 5);
    expect(isCardPlayable(num('a', 'red', 9), pubWith(top, true), null)).toBe(true);
  });

  it('isCardPlayable_SameValueOtherColorWithoutGoAgain', () => {
    const top = num('t', 'red', 5);
    expect(isCardPlayable(num('a', 'blue', 5), pubWith(top, false), null)).toBe(true);
  });

  const recycle: Card = { id: 'r', color: 'black', kind: 'recycle', value: null };
  const black = (id: string, kind: Card['kind'], value: number | null = null): Card => ({ id, color: 'black', kind, value });
  const withCopy = (copies: Card | null, pending: PublicState['pending']): PublicState =>
    ({ ...pubWith(num('t', 'red', 5), false), recycleCopies: copies, pending } as PublicState);

  it('isCardPlayable_RecycleAnswersAStackByCopyingAShield', () => {
    expect(isCardPlayable(recycle, withCopy(black('s', 'shield'), { total: 6, topValue: 4, source: 'colorDraw' }), null)).toBe(true);
  });

  it('isCardPlayable_RecycleCannotCopyTheDuelCardOnAStack', () => {
    expect(isCardPlayable(recycle, withCopy(black('d', 'duel'), { total: 4, topValue: 4, source: 'blackDraw' }), null)).toBe(false);
  });

  it('isCardPlayable_RecycleHasNothingToCopyFromAShieldWithoutAStack', () => {
    expect(isCardPlayable(recycle, withCopy(black('s', 'shield'), null), null)).toBe(false);
  });

  it('isCardPlayable_RecycleCannotCopyTheOpener', () => {
    expect(isCardPlayable(recycle, withCopy(null, null), null)).toBe(false);
  });
});
