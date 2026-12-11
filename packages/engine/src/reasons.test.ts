import { describe, it, expect } from 'vitest';
import { isMoveLegal } from './rules';
import { classifySet } from './combos';
import { DEFAULT_CONFIG } from './config';
import { createGame, type GameState, type PlayerState } from './state';
import { REASON_CODES } from './reasons';
import type { Card } from './cards';

const top: Card = { id: 't', color: 'red', kind: 'number', value: 5 };
const cardOf = (over: Partial<Card>): Card => ({ id: 'x', color: 'red', kind: 'number', value: 1, ...over });

function mk(over: Partial<GameState>, hand: Card[]): GameState {
  const players: PlayerState[] = [
    { id: 'p1', name: 'A', isBot: false, connected: true, status: 'active', hand },
    { id: 'p2', name: 'B', isBot: false, connected: true, status: 'active', hand: [cardOf({ id: 'z' })] },
  ];
  return { ...createGame([{ id: 'p1', name: 'A', isBot: false }, { id: 'p2', name: 'B', isBot: false }], DEFAULT_CONFIG, 's'),
    players, discardPile: [top], currentColor: 'red', pending: null, ...over };
}

function codeOf(state: GameState, move: Parameters<typeof isMoveLegal>[1]) {
  const r = isMoveLegal(state, move);
  return r.ok ? null : { code: r.code, details: r.details };
}

describe('rejection codes', () => {
  it('turn and card checks carry a code', () => {
    const s = mk({}, [cardOf({ id: 'a', value: 9 }), cardOf({ id: 'b', color: 'blue', value: 9 })]);
    expect(codeOf(s, { type: 'draw', playerId: 'p2' })?.code).toBe('notYourTurn');
    expect(codeOf(s, { type: 'play', playerId: 'p1', cardIds: ['nope'] })?.code).toBe('cardNotInHand');
    expect(codeOf(s, { type: 'play', playerId: 'p1', cardIds: ['b'] })?.code).toBe('notPlayable');
    expect(codeOf(s, { type: 'play', playerId: 'p1', cardIds: ['a', 'a'] })?.code).toBe('duplicateCard');
  });
  it('shield without the card carries the kind as a detail', () => {
    const s = mk({ pending: { total: 2, topValue: 2, source: 'colorDraw' } }, [cardOf({ id: 'a' }), cardOf({ id: 'b' })]);
    expect(codeOf(s, { type: 'shield', playerId: 'p1' })).toEqual({ code: 'noCardOfKind', details: { kind: 'shield' } });
  });
  it('black finish and missing color', () => {
    const s = mk({}, [cardOf({ id: 'w', color: 'black', kind: 'wild', value: null }), cardOf({ id: 'a' })]);
    expect(codeOf(s, { type: 'play', playerId: 'p1', cardIds: ['w'] })?.code).toBe('chooseColor');
    const one = mk({}, [cardOf({ id: 'w', color: 'black', kind: 'wild', value: null })]);
    expect(codeOf(one, { type: 'play', playerId: 'p1', cardIds: ['w'], chosenColor: 'red' })?.code).toBe('cannotFinishBlack');
  });
  it('classifySet rejections carry a code', () => {
    const r = classifySet([]);
    expect(!r.ok && r.code).toBe('noCards');
    const two = classifySet([cardOf({ id: 'a', value: 1 }), cardOf({ id: 'b', color: 'blue', value: 2 })]);
    expect(!two.ok && two.code).toBe('badPairOrX2');
  });
  it('REASON_CODES has no duplicates', () => {
    expect(new Set(REASON_CODES).size).toBe(REASON_CODES.length);
  });
});
