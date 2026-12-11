import { describe, expect, it } from 'vitest';
import type { Card, CardColor } from '@last-card/engine';
import type { ComboContext } from './combo';
import { nextSelection } from './hand-select';

let seq = 0;
const num = (color: CardColor, value: number): Card => ({ id: `n${seq++}`, color, kind: 'number', value });

const top = num('red', 1);
const ctx: ComboContext = {
  pub: { discardTop: top, currentColor: 'red', colorLocked: false, pending: null, pendingUntil: null, goAgain: false, phase: 'playing' },
  handSize: 10,
  drawnPlayableCardId: null,
};

const a = num('red', 5);
const a2 = num('red', 5);
const lone = num('red', 9);
const other = num('blue', 2);
const hand = [a, a2, lone, other];
const playable = (c: Card): boolean => c.color === 'red';

describe('nextSelection', () => {
  it('noMates_PlaysAtOnce', () => {
    expect(nextSelection(null, lone, hand, ctx, playable)).toEqual({ selection: null, playNow: [lone.id], shake: false });
  });

  it('withMates_SelectsLead', () => {
    expect(nextSelection(null, a, hand, ctx, playable)).toEqual({ selection: [a.id], playNow: null, shake: false });
  });

  it('tapMate_Adds', () => {
    expect(nextSelection([a.id], a2, hand, ctx, playable).selection).toEqual([a.id, a2.id]);
  });

  it('tapPicked_Removes', () => {
    expect(nextSelection([a.id, a2.id], a2, hand, ctx, playable).selection).toEqual([a.id]);
  });

  it('tapLead_Cancels', () => {
    expect(nextSelection([a.id, a2.id], a, hand, ctx, playable)).toEqual({ selection: null, playNow: null, shake: false });
  });

  it('tapNonMate_Shakes', () => {
    expect(nextSelection([a.id], lone, hand, ctx, playable)).toEqual({ selection: [a.id], playNow: null, shake: true });
  });

  it('unplayableWithoutSelection_Shakes', () => {
    expect(nextSelection(null, other, hand, ctx, playable)).toEqual({ selection: null, playNow: null, shake: true });
  });
});
