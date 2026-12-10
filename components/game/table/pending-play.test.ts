import { describe, expect, it } from 'vitest';
import type { Card } from '@last-card/engine';
import { isPendingSettled, visibleHand, type PendingPlay } from './pending-play';

const card = (id: string): Card => ({ id, kind: 'number', color: 'red', value: 1 }) as Card;

const hand = [card('a'), card('b'), card('c'), card('d')];

describe('visibleHand', () => {
  it('visibleHand_NoPending_ReturnsHandUnchanged', () => {
    expect(visibleHand(hand, null)).toBe(hand);
  });

  it('visibleHand_Pending_RemovesPlayedIds', () => {
    const pending: PendingPlay = { cardIds: ['b', 'd'], cards: [hand[1], hand[3]] };
    expect(visibleHand(hand, pending).map((c) => c.id)).toEqual(['a', 'c']);
  });
});

describe('isPendingSettled', () => {
  const pending: PendingPlay = { cardIds: ['b', 'c'], cards: [hand[1], hand[2]] };

  it('isPendingSettled_IdsStillInHand_False', () => {
    expect(isPendingSettled(pending, hand)).toBe(false);
  });

  it('isPendingSettled_NoIdsInHand_True', () => {
    expect(isPendingSettled(pending, [hand[0], hand[3]])).toBe(true);
  });

  it('isPendingSettled_SomeIdsLeft_False', () => {
    expect(isPendingSettled(pending, [hand[0], hand[2]])).toBe(false);
  });
});
