import { describe, it, expect } from 'vitest';
import { applyMove } from './moves';
import { isMoveLegal } from './rules';
import { parseMove } from './types';
import { DEFAULT_CONFIG } from './config';
import type { GameState, PlayerState } from './state';
import type { Card, CardColor } from './cards';

// Inputs a client can hand-craft through the submitMove callable; none may break the rules.

const C = (over: Partial<Card>): Card => ({ id: 'x', color: 'red', kind: 'number', value: 1, ...over });
function mk(hands: Card[][]): GameState {
  const players: PlayerState[] = ['p1', 'p2', 'p3'].map((id, i) => ({
    id, name: id, isBot: false, connected: true, status: 'active',
    hand: hands[i]?.length ? hands[i] : [C({ id: `pad${i}`, color: 'blue', value: 1 })],
  }));
  return {
    phase: 'playing', config: DEFAULT_CONFIG, players,
    drawPile: Array.from({ length: 40 }, (_, i) => C({ id: `d${i}`, color: 'green', value: (i % 9) + 1 })),
    discardPile: [C({ id: 'top', color: 'red', value: 5 })],
    currentColor: 'red', colorLocked: false, turnIndex: 0, direction: 1,
    pending: null, pendingUntil: null, duel: null, bombResponse: null, goAgain: false, drawnPlayable: null,
    winnerId: null, seed: 's', log: [], chainId: 0, eventSeq: 0,
  };
}
const totalCards = (s: GameState): number =>
  s.drawPile.length + s.discardPile.length + s.players.reduce((n, p) => n + p.hand.length, 0);
const pad = C({ id: 'k', color: 'blue', value: 2 });

describe('parseMove (untrusted callable input)', () => {
  it('accepts a well-formed play', () => {
    expect(parseMove({ type: 'play', playerId: 'p1', cardIds: ['a'], chosenColor: 'red' })).not.toBeNull();
  });
  it('maps null optionals (the callable client encodes undefined as null) to undefined', () => {
    const m = parseMove({ type: 'play', playerId: 'p1', cardIds: ['a'], chosenColor: null, targetId: null, giftCardId: null, minusDiscardIds: null });
    expect(m).toEqual({ type: 'play', playerId: 'p1', cardIds: ['a'] });
  });
  it.each([
    ['non-array cardIds', { type: 'play', playerId: 'p1', cardIds: 'a' }],
    ['empty cardIds', { type: 'play', playerId: 'p1', cardIds: [] }],
    ['unknown color', { type: 'play', playerId: 'p1', cardIds: ['a'], chosenColor: 'orange' }],
    ['black as chosen color', { type: 'play', playerId: 'p1', cardIds: ['a'], chosenColor: 'black' }],
    ['unknown type', { type: 'cheat', playerId: 'p1' }],
    ['missing playerId', { type: 'draw' }],
    ['null', null],
  ])('rejects %s', (_label, raw) => {
    expect(parseMove(raw)).toBeNull();
  });
});

describe('isMoveLegal guards the engine even without parseMove', () => {
  it('rejects the same card id twice (fake pair)', () => {
    const s = mk([[C({ id: 'a', value: 5 }), pad], [], []]);
    expect(isMoveLegal(s, { type: 'play', playerId: 'p1', cardIds: ['a', 'a'] }).ok).toBe(false);
  });
  it.each(['orange', 'black'])('rejects chosenColor %s on a wild', (color) => {
    const s = mk([[C({ id: 'w', color: 'black', kind: 'wild', value: null }), pad], [], []]);
    const move = { type: 'play' as const, playerId: 'p1', cardIds: ['w'], chosenColor: color as CardColor };
    expect(isMoveLegal(s, move).ok).toBe(false);
  });
  it('rejects gifting the gift card itself', () => {
    const s = mk([[C({ id: 'g', color: 'black', kind: 'gift', value: null }), pad, C({ id: 'k2', value: 3 })], [], []]);
    const move = { type: 'play' as const, playerId: 'p1', cardIds: ['g'], targetId: 'p2', giftCardId: 'g' };
    expect(isMoveLegal(s, move).ok).toBe(false);
  });
});

describe('minus keeps dumped cards in the game', () => {
  it('puts dumped cards at the bottom of the discard pile', () => {
    const s = mk([[C({ id: 'm', kind: 'minus', value: null }), C({ id: 'r1', value: 3 }), C({ id: 'r2', value: 4 }), pad], [], []]);
    const r = applyMove(s, { type: 'play', playerId: 'p1', cardIds: ['m'], minusDiscardIds: ['r1', 'r2'] });
    expect(totalCards(r)).toBe(totalCards(s));
    expect(r.discardPile.at(-1)!.id).toBe('m');              // the minus stays on top
    expect(r.discardPile.slice(0, 2).map((c) => c.id)).toEqual(['r1', 'r2']);
  });
});
