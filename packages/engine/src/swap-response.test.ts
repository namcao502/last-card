import { describe, expect, it } from 'vitest';
import { botChooseMove } from './bot';
import type { Card } from './cards';
import { DEFAULT_CONFIG } from './config';
import { applyMove, endOnTime, forfeit, skipTurn, takeOverSeat } from './moves';
import { isMoveLegal } from './rules';
import { activeId, type GameState } from './state';
import type { Move } from './types';
import { redactFor } from './view';

const N = (id: string, value = 1): Card => ({ id, color: 'blue', kind: 'number', value });
const B = (id: string, kind: Card['kind']): Card => ({ id, color: 'black', kind, value: null });
function mk(hands: Card[][], over: Partial<GameState> = {}): GameState {
  return {
    phase: 'playing', config: DEFAULT_CONFIG,
    players: hands.map((hand, i) => ({ id: `p${i + 1}`, name: `p${i + 1}`, isBot: false, connected: true, status: 'active' as const, hand })),
    drawPile: Array.from({ length: 40 }, (_, i) => N(`d${i}`)), discardPile: [N('under'), { ...N('top', 9), color: 'red' }], currentColor: 'red',
    colorLocked: false, turnIndex: 0, direction: 1, pending: null, pendingUntil: null, duel: null, bombResponse: null,
    goAgain: false, drawnPlayable: null, winnerId: null, seed: 's', log: [], chainId: 0, eventSeq: 0, ...over,
  };
}
const swap = (targetId: string, id = 'sw', extra: object = {}): Move => ({ type: 'play', playerId: 'p1', cardIds: [id], targetId, ...extra });
const ids = (s: GameState, i: number): string[] => s.players[i].hand.map((c) => c.id);
/** p1 swaps with p3, who holds a shield, a counter and one number. */
const asked = (): GameState => applyMove(mk([[B('sw', 'swap'), N('a')], [N('b')], [B('sh', 'shield'), B('co', 'counter'), N('c')]]), swap('p3'));

describe('answering a swap (RD25)', () => {
  it('nothing moves until the target answers', () => {
    const s = asked();
    expect(s.phase).toBe('targetResponse');
    expect(s.targetResponse).toEqual({ kind: 'swap', actorId: 'p1', targetId: 'p3' });
    expect(activeId(s)).toBe('p3');
    expect(redactFor(s, null)).toMatchObject({ turnId: 'p3', targetResponse: { targetId: 'p3' } });
    expect([ids(s, 0), ids(s, 2)]).toEqual([['a'], ['sh', 'co', 'c']]);
  });

  it.each(['shield', 'counter'] as const)('a %s cancels it, costs that card, and play goes on after the swapper', (type) => {
    const s = applyMove(asked(), { type, playerId: 'p3' });
    expect(s).toMatchObject({ phase: 'playing', targetResponse: null, turnIndex: 1, currentColor: 'red' });
    expect(ids(s, 0)).toEqual(['a']);
    expect(ids(s, 2)).toHaveLength(2);
    expect(s.players[2].hand.some((c) => c.kind === type)).toBe(false);
    expect(s.discardPile.at(-1)?.kind).toBe(type);
    expect(s.log.at(-1)).toMatchObject({ actorId: 'p3', kind: type });
  });

  it('accepting trades the hands without drawing a card', () => {
    const s = applyMove(asked(), { type: 'draw', playerId: 'p3' });
    expect(s).toMatchObject({ phase: 'playing', targetResponse: null, turnIndex: 1 });
    expect([ids(s, 0), ids(s, 2)]).toEqual([['sh', 'co', 'c'], ['a']]);
    expect(s.drawPile).toHaveLength(40);
  });

  it('only the target may answer, and only with a shield, a counter or by accepting', () => {
    const s = asked();
    expect(isMoveLegal(s, { type: 'draw', playerId: 'p2' })).toMatchObject({ ok: false, code: 'notYourTurn' });
    expect(isMoveLegal(s, { type: 'play', playerId: 'p3', cardIds: ['c'] })).toMatchObject({ ok: false, code: 'targetResponseOnly' });
    const empty = applyMove(mk([[B('sw', 'swap'), N('a')], [N('b'), N('b2')], [N('c')]]), swap('p2'));
    expect(isMoveLegal(empty, { type: 'shield', playerId: 'p2' })).toMatchObject({ ok: false, code: 'noCardOfKind' });
  });

  it('a last card cannot block (RD19)', () => {
    const s = applyMove(mk([[B('sw', 'swap'), N('a')], [B('sh', 'shield')], [N('c')]]), swap('p2'));
    expect(isMoveLegal(s, { type: 'shield', playerId: 'p2' })).toMatchObject({ ok: false, code: 'lastCardShield' });
    expect(isMoveLegal(s, { type: 'draw', playerId: 'p2' }).ok).toBe(true);
  });

  it('a recycled swap can be blocked too, and keeps the chosen color', () => {
    const s = applyMove(mk([[B('re', 'recycle'), N('a')], [B('sh', 'shield'), N('b')], [N('c')]], { discardPile: [N('under'), B('sw', 'swap')] }),
      swap('p2', 're', { chosenColor: 'green' }));
    expect(s.phase).toBe('targetResponse');
    expect(applyMove(s, { type: 'shield', playerId: 'p2' })).toMatchObject({ phase: 'playing', currentColor: 'green', turnIndex: 1 });
  });

  it('a skipped target and an ended clock both accept the swap', () => {
    expect(ids(skipTurn(asked()), 2)).toEqual(['a']);
    expect(endOnTime(asked()).winnerId).toBe('p2'); // 3, 1 and 1 cards after the trade; p2 acts first
    expect(ids(endOnTime(asked()), 0)).toHaveLength(3);
  });

  it.each([['p1', 1], ['p3', 1]] as const)('%s leaving calls it off', (gone, turnIndex) => {
    const s = forfeit(asked(), gone);
    expect(s).toMatchObject({ phase: 'playing', targetResponse: null, turnIndex });
    expect([ids(s, 0), ids(s, 2)]).toEqual([['a'], ['sh', 'co', 'c']]);
  });

  it('a bystander leaving changes nothing', () => {
    expect(forfeit(asked(), 'p2')).toMatchObject({ phase: 'targetResponse', targetResponse: { targetId: 'p3' } });
  });

  it('follows a seat that a human takes over', () => {
    const s = asked();
    const bots = { ...s, players: s.players.map((p) => ({ ...p, isBot: true })) };
    expect(takeOverSeat(bots, 'p3', { id: 'gil', name: 'Gil', isBot: false }).targetResponse).toEqual({ kind: 'swap', actorId: 'p1', targetId: 'gil' });
    expect(takeOverSeat(bots, 'p1', { id: 'gil', name: 'Gil', isBot: false }).targetResponse?.actorId).toBe('gil');
  });

  it('a bot blocks a swap that would leave it with more cards, and accepts a good one', () => {
    const facing = (mine: number): GameState =>
      applyMove(mk([[B('sw', 'swap'), N('a'), N('a2'), N('a3')], [B('sh', 'shield'), ...Array.from({ length: mine - 1 }, (_, i) => N(`b${i}`))], [N('c')]]), swap('p2'));
    expect(botChooseMove(facing(2), 'p2').type).toBe('shield');
    expect(botChooseMove(facing(3), 'p2').type).toBe('draw');
    expect(botChooseMove(facing(6), 'p2').type).toBe('draw');
  });
});
