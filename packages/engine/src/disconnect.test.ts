import { describe, it, expect } from 'vitest';
import { createGame } from './state';
import { skipTurn, forfeit, seatPlayer, takeOverSeat } from './moves';
import { DEFAULT_CONFIG } from './config';

const seeds = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, isBot: false }));

describe('skipTurn', () => {
  it('advances to the next active player with no draw on a plain turn', () => {
    const g = createGame(seeds(3), DEFAULT_CONFIG, 'seed-skip');
    const handBefore = g.players[0].hand.length;
    const next = skipTurn(g);
    expect(next.turnIndex).toBe(1);
    expect(next.players[0].hand.length).toBe(handBefore); // skipped, not drawn
    expect(g.turnIndex).toBe(0);                          // input unchanged (immutability)
  });

  it('absorbs a pending draw stack as the safe default', () => {
    const g = { ...createGame(seeds(3), DEFAULT_CONFIG, 'seed-pending'),
      pending: { total: 2, topValue: 2, source: 'colorDraw' as const } };
    const before = g.players[0].hand.length;
    const next = skipTurn(g);
    expect(next.players[0].hand.length).toBe(before + 2);
    expect(next.pending).toBeNull();
    expect(next.turnIndex).toBe(1);
  });
});

describe('forfeit', () => {
  it('moves the player to the audience and advances if it was their turn', () => {
    const g = createGame(seeds(3), DEFAULT_CONFIG, 'seed-forfeit');
    const next = forfeit(g, 'p0');
    expect(next.players[0].status).toBe('out');
    expect(next.turnIndex).toBe(1);
    expect(g.players[0].status).toBe('active');           // input unchanged
  });

  it('ends a 2-player game when one player forfeits', () => {
    const g = createGame(seeds(2), DEFAULT_CONFIG, 'seed-2p');
    const next = forfeit(g, 'p0');
    expect(next.phase).toBe('gameOver');
    expect(next.winnerId).toBe('p1');
  });

  it('keeps the current turn when a non-active-turn player forfeits', () => {
    const g = createGame(seeds(3), DEFAULT_CONFIG, 'seed-other');
    const next = forfeit(g, 'p2');
    expect(next.players[2].status).toBe('out');
    expect(next.turnIndex).toBe(0);
    expect(next.winnerId).toBeNull();
  });

  it('is a no-op for an already-out player', () => {
    const g = createGame(seeds(3), DEFAULT_CONFIG, 'seed-noop');
    const once = forfeit(g, 'p2');
    const twice = forfeit(once, 'p2');
    expect(twice.players[2].status).toBe('out');
    expect(twice.turnIndex).toBe(once.turnIndex);
  });
});

describe('seatPlayer', () => {
  it('appends a new active player and deals a starting hand', () => {
    const g = createGame(seeds(2), DEFAULT_CONFIG, 'seed-add');
    const next = seatPlayer(g, { id: 'newbie', name: 'New', isBot: false });
    expect(next.players).toHaveLength(3);
    const added = next.players.find((p) => p.id === 'newbie')!;
    expect(added.status).toBe('active');
    expect(added.hand.length).toBe(DEFAULT_CONFIG.startingHandSize);
    expect(next.turnIndex).toBe(g.turnIndex); // append keeps the current turn valid
  });

  it('reactivates an out player (reconnect)', () => {
    const g = createGame(seeds(3), DEFAULT_CONFIG, 'seed-react');
    const out = forfeit(g, 'p1');
    expect(out.players[1].status).toBe('out');
    const back = seatPlayer(out, { id: 'p1', name: 'P1', isBot: false });
    expect(back.players[1].status).toBe('active');
  });
});

describe('takeOverSeat', () => {
  const withBot = () => createGame([
    { id: 'h', name: 'Hana', isBot: false }, { id: 'bot_1', name: 'Bot Rex', isBot: true }, { id: 'bot_2', name: 'Bot Mia', isBot: true },
  ], DEFAULT_CONFIG, 'seed-take');

  it('gives a human the bot seat with its hand, turn position and every id reference', () => {
    const g = { ...withBot(), turnIndex: 1, drawnPlayable: { playerId: 'bot_1', cardId: 'x' },
      duel: { challengerId: 'h', opponentId: 'bot_1', activeId: 'bot_1' } };
    const next = takeOverSeat(g, 'bot_1', { id: 'gil', name: 'Gil', isBot: false });
    const seat = next.players[1];
    expect(seat).toMatchObject({ id: 'gil', name: 'Gil', isBot: false, status: 'active' });
    expect(seat.hand).toEqual(g.players[1].hand);
    expect(next.turnIndex).toBe(1);
    expect(next.drawnPlayable?.playerId).toBe('gil');
    expect(next.duel).toEqual({ challengerId: 'h', opponentId: 'gil', activeId: 'gil' });
    expect(next.log.at(-1)).toMatchObject({ actorId: 'gil', kind: 'system' });
    expect(g.players[1].id).toBe('bot_1'); // input unchanged
  });

  it('remaps a bomb response queue', () => {
    const g = { ...withBot(), phase: 'bombResponse' as const,
      bombResponse: { bomberId: 'bot_2', pending: ['h', 'bot_1'], bomberDraw: 0, endColor: 'red' as const } };
    const next = takeOverSeat(g, 'bot_1', { id: 'gil', name: 'Gil', isBot: false });
    expect(next.bombResponse?.pending).toEqual(['h', 'gil']);
  });

  it('returns the state unchanged for a seat that is not an active bot', () => {
    const g = withBot();
    expect(takeOverSeat(g, 'h', { id: 'gil', name: 'Gil', isBot: false })).toBe(g);
    expect(takeOverSeat(g, 'nobody', { id: 'gil', name: 'Gil', isBot: false })).toBe(g);
  });
});
