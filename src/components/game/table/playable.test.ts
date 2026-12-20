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
});
