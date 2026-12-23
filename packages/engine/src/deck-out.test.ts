import { describe, expect, it } from 'vitest';
import type { Card } from './cards';
import { DEFAULT_CONFIG, mergeConfig } from './config';
import { applyMove, skipTurn } from './moves';
import { activeId, createGame, type GameState } from './state';
import { redactFor } from './view';

const C = (id: string, value = 1, color: Card['color'] = 'blue', kind: Card['kind'] = 'number'): Card => ({ id, color, kind, value });
const hand = (id: string, ...values: number[]): Card[] => values.map((v, i) => C(`${id}${i}`, v));
/** Every card is in a hand: only the top of the discard pile is on the table. p1 to act. */
function mk(hands: Card[][], over: Partial<GameState> = {}): GameState {
  return {
    phase: 'playing', config: DEFAULT_CONFIG,
    players: hands.map((h, i) => ({ id: `p${i + 1}`, name: `p${i + 1}`, isBot: false, connected: true, status: 'active' as const, hand: h })),
    drawPile: [], discardPile: [C('top', 9, 'red')], currentColor: 'red', colorLocked: false, turnIndex: 0, direction: 1,
    pending: null, pendingUntil: null, duel: null, bombResponse: null, goAgain: false, drawnPlayable: null, winnerId: null,
    seed: 's', log: [], chainId: 0, eventSeq: 0, ...over,
  };
}
const pass = (s: GameState): GameState => applyMove(s, { type: 'draw', playerId: activeId(s)! });
const left = (s: GameState) => { const v = redactFor(s, null); return [v.cardsLeft, v.passesLeft]; };

describe('no cards left to draw', () => {
  it('counts down one passed turn at a time, then the fewest cards win', () => {
    let s = mk([hand('a', 1, 2, 3), hand('b', 1, 2), hand('c', 1, 2, 3, 4)]);
    expect(left(s)).toEqual([0, 3]);
    s = pass(s);
    expect(left(s)).toEqual([0, 2]);
    s = pass(s);
    expect(s.phase).toBe('playing');
    s = pass(s);
    expect(s).toMatchObject({ phase: 'gameOver', winnerId: 'p2' });
    expect(s.log.at(-1)).toMatchObject({ kind: 'win', actorId: 'p2', text: 'wins with the fewest cards!' });
  });

  it('a tie goes to the lowest hand points, then to whoever acts first', () => {
    expect(pass(pass(mk([hand('a', 9, 9), hand('b', 1, 2)]))).winnerId).toBe('p2');
    expect(pass(pass(mk([hand('a', 1, 2), hand('b', 1, 2)]))).winnerId).toBe('p1');
  });

  it('any card played starts the count over, and gives the deck a card again', () => {
    let s = mk([hand('a', 1, 2), [C('r', 5, 'red'), ...hand('b', 1, 2)], hand('c', 1, 2)]);
    s = pass(s);
    s = applyMove(s, { type: 'play', playerId: 'p2', cardIds: ['r'] });
    expect(left(s)).toEqual([1, null]);
    s = pass(s); // p3 draws the reshuffled card
    expect(s.players[2].hand).toHaveLength(3);
    expect(left(s)).toEqual([0, 3]);
  });

  it('a skipped offline player counts as a pass; a knocked-out one is not waited for', () => {
    expect(skipTurn(pass(mk([hand('a', 1, 2), hand('b', 1)]))).winnerId).toBe('p2');
    const s = mk([hand('a', 1, 2), hand('b', 1), []]);
    const out = { ...s, players: s.players.map((p, i) => (i === 2 ? { ...p, status: 'out' as const } : p)) };
    expect(left(out)).toEqual([0, 2]);
    expect(pass(pass(out)).winnerId).toBe('p2');
  });

  it('a stack nobody can pay is a pass too', () => {
    const s = pass(mk([hand('a', 1, 2), hand('b', 1)], { pending: { total: 4, topValue: 4, source: 'blackDraw' } }));
    expect(s.pending).toBeNull();
    expect(left(s)).toEqual([0, 1]);
  });

  it('does not count while cards can still be drawn, nor on games stored before the rule', () => {
    const s = pass(mk([hand('a', 1, 2), hand('b', 1)], { drawPile: [C('x', 3), C('y', 4)] }));
    expect(left(s)).toEqual([1, null]);
    expect(redactFor(mk([hand('a', 1), hand('b', 1)]), null).passesLeft).toBe(2); // no emptyPasses field at all
  });

  it.each([4, 5])('a table that only ever draws always finishes (%i colours, 2 to 10 players)', (colors) => {
    for (let n = 2; n <= 10; n++) {
      let s = createGame(Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `p${i}`, isBot: true })), mergeConfig({ colors, maxPlayers: 10 }), 'x');
      let moves = 0;
      while (s.phase !== 'gameOver' && moves++ < 1000) s = pass(s);
      expect(s.phase, `${n} players`).toBe('gameOver');
    }
  });
});
