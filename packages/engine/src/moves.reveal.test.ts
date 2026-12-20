import { describe, it, expect } from 'vitest';
import { applyMove } from './moves';
import { DEFAULT_CONFIG } from './config';
import type { GameState, PlayerState } from './state';
import type { Card } from './cards';

// Penalty draws are public: the log line carries the drawn cards so every seat can see them.
const C = (over: Partial<Card>): Card => ({ id: 'x', color: 'red', kind: 'number', value: 1, ...over });
function mk(over: Partial<GameState>, hands: Card[][]): GameState {
  const players: PlayerState[] = ['p1', 'p2', 'p3'].map((id, i) => ({
    id, name: id, isBot: false, connected: true, status: 'active',
    hand: hands[i]?.length ? hands[i] : [C({ id: `pad${i}`, color: 'blue', value: 1 }), C({ id: `pq${i}`, color: 'blue', value: 2 })],
  }));
  return {
    phase: 'playing', config: DEFAULT_CONFIG, players,
    drawPile: Array.from({ length: 10 }, (_, i) => C({ id: `d${i}`, color: 'green', value: (i % 9) + 1 })),
    discardPile: [C({ id: 'top', color: 'red', value: 5 })],
    currentColor: 'red', colorLocked: false, turnIndex: 0, direction: 1,
    pending: null, pendingUntil: null, duel: null, bombResponse: null, goAgain: false, drawnPlayable: null, winnerId: null, seed: 's', log: [], chainId: 0, eventSeq: 0, ...over,
  };
}
const ids = (cards: Card[] | undefined): string[] | undefined => cards?.map((c) => c.id);

describe('penalty draws reveal the drawn cards in the log', () => {
  it('taking a draw stack logs the drawn cards', () => {
    const s = mk({ pending: { total: 3, topValue: 3, source: 'colorDraw' }, chainId: 1 }, [[], [], []]);
    const r = applyMove(s, { type: 'draw', playerId: 'p1' });
    const entry = r.log.find((e) => e.kind === 'draw');
    expect(ids(entry?.cards)).toEqual(['d9', 'd8', 'd7']);
  });

  it('a voluntary single draw stays hidden', () => {
    const r = applyMove(mk({}, [[], [], []]), { type: 'draw', playerId: 'p1' });
    expect(r.log.find((e) => e.kind === 'draw')?.cards).toBeUndefined();
  });

  it('/2 logs the halved draw', () => {
    const s = mk({ pending: { total: 4, topValue: 4, source: 'blackDraw' }, chainId: 1 },
      [[C({ id: 'v', color: 'black', kind: 'div', value: 2 }), C({ id: 'k', value: 3 })], [], []]);
    const r = applyMove(s, { type: 'play', playerId: 'p1', cardIds: ['v'] });
    expect(ids(r.log.find((e) => e.text.startsWith('/2'))?.cards)).toEqual(['d9', 'd8']);
  });

  it('bomb: the taker and the bounced bomber both log their cards', () => {
    const s = mk({}, [
      [C({ id: 'a', color: 'black', kind: 'bomb', value: 4 }), C({ id: 'k', value: 3 })],
      [C({ id: 'p2a', value: 1 })],
      [C({ id: 'cn', color: 'black', kind: 'counter', value: null }), C({ id: 'p3a', value: 2 })],
    ]);
    const entered = applyMove(s, { type: 'play', playerId: 'p1', cardIds: ['a'], chosenColor: 'green' });
    const afterP2 = applyMove(entered, { type: 'draw', playerId: 'p2' });
    expect(ids(afterP2.log.find((e) => e.actorId === 'p2' && e.kind === 'draw')?.cards)).toEqual(['d9', 'd8', 'd7', 'd6']);
    const done = applyMove(afterP2, { type: 'counter', playerId: 'p3' });
    const bomberDraw = done.log.find((e) => e.actorId === 'p1' && e.kind === 'draw');
    expect(bomberDraw?.drawCount).toBe(4);
    expect(ids(bomberDraw?.cards)).toEqual(['d5', 'd4', 'd3', 'd2']);
  });

  it('draw-until-color logs every card drawn up to the color', () => {
    const duc = C({ id: 'a', color: 'black', kind: 'drawUntilColor', value: null });
    const pile = [C({ id: 'g', color: 'green', value: 1 }), C({ id: 'r1', color: 'red', value: 2 }), C({ id: 'r2', color: 'red', value: 3 })];
    const opened = applyMove(mk({ drawPile: pile }, [[duc, C({ id: 'k', value: 3 })], [], []]),
      { type: 'play', playerId: 'p1', cardIds: ['a'], chosenColor: 'green' });
    const r = applyMove(opened, { type: 'draw', playerId: 'p2' });
    expect(ids(r.log.find((e) => e.kind === 'draw')?.cards)).toEqual(['r2', 'r1', 'g']);
  });
});
