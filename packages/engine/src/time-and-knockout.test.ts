import { describe, expect, it } from 'vitest';
import type { Card } from './cards';
import { DEFAULT_CONFIG, mergeConfig, ruleConfigSchema } from './config';
import { applyMove, endOnTime, forfeit, seatPlayer, takeOverSeat } from './moves';
import { activeId, WIN_TEXT, type GameState, type PlayerState } from './state';

const C = (id: string, value = 1, kind: Card['kind'] = 'number', color: Card['color'] = 'blue'): Card => ({ id, color, kind, value });
const hand = (id: string, n: number): Card[] => Array.from({ length: n }, (_, i) => C(`${id}${i}`));
function mk(hands: Card[][], over: Partial<GameState> = {}): GameState {
  return {
    phase: 'playing', config: DEFAULT_CONFIG,
    players: hands.map((h, i) => ({ id: `p${i + 1}`, name: `p${i + 1}`, isBot: false, connected: true, status: 'active' as const, hand: h })),
    drawPile: hand('d', 60), discardPile: [C('top', 9, 'number', 'red')], currentColor: 'red', colorLocked: false, turnIndex: 0, direction: 1,
    pending: null, pendingUntil: null, duel: null, bombResponse: null, goAgain: false, drawnPlayable: null, winnerId: null,
    seed: 's', log: [], chainId: 0, eventSeq: 0, ...over,
  };
}
const withPlayer = (s: GameState, id: string, over: Partial<PlayerState>): GameState =>
  ({ ...s, players: s.players.map((p) => (p.id === id ? { ...p, ...over } : p)) });
const duelState = (h1: Card[], h2: Card[]): GameState => mk([h1, h2, hand('c', 3)], {
  phase: 'duel', duel: { challengerId: 'p1', opponentId: 'p2', activeId: 'p2' }, pending: { total: 4, topValue: 4, source: 'blackDraw' },
});

describe('a knocked-out player stays out (RD20)', () => {
  it('cannot be seated again, unlike one who left', () => {
    const s = applyMove(mk([hand('a', 29), hand('b', 3), hand('c', 3)], { pending: { total: 4, topValue: 4, source: 'blackDraw' } }), { type: 'draw', playerId: 'p1' });
    expect(s.players[0]).toMatchObject({ status: 'out', knockedOut: true });
    expect(seatPlayer(s, { id: 'p1', name: 'p1', isBot: false }).players[0].status).toBe('out');
    const left = forfeit(s, 'p2');
    expect(left.players[1].knockedOut).toBeUndefined();
    expect(seatPlayer(left, { id: 'p2', name: 'p2', isBot: false }).players[1].status).toBe('active');
  });

  it('a player who left and takes a bot seat is at the table once, and their old hand is back in the deck', () => {
    const base = withPlayer(withPlayer(mk([hand('a', 3), hand('b', 4), hand('c', 5)], { turnIndex: 2 }), 'p1', { status: 'out' }), 'p2', { isBot: true });
    const s = takeOverSeat(base, 'p2', { id: 'p1', name: 'Ann', isBot: false });
    expect(s.players.map((p) => [p.id, p.hand.length])).toEqual([['p1', 4], ['p3', 5]]);
    expect(activeId(s)).toBe('p3');
    expect(s.discardPile).toHaveLength(4);
    expect(s.discardPile.at(-1)?.id).toBe('top');
    expect(base.players).toHaveLength(3);
  });
});

describe('hand limit (RD20)', () => {
  const draws = (config: GameState['config'], held: number): GameState =>
    applyMove(mk([hand('a', held), hand('b', 3), hand('c', 3)], { config, pending: { total: 4, topValue: 4, source: 'blackDraw' } }), { type: 'draw', playerId: 'p1' });

  it('is 30 by default, 25 when the room asks for it, and nothing else', () => {
    expect(DEFAULT_CONFIG.maxHand).toBe(30);
    expect(mergeConfig({ maxHand: 25 }).maxHand).toBe(25);
    for (const maxHand of [0, 24, 27, 31]) expect(ruleConfigSchema.safeParse({ ...DEFAULT_CONFIG, maxHand }).success).toBe(false);
  });
  it('25 keeps a player holding 25 and knocks out one holding 26', () => {
    const config = mergeConfig({ maxHand: 25 });
    expect(draws(config, 21).players[0]).toMatchObject({ status: 'active' });
    expect(draws(config, 21).players[0].hand).toHaveLength(25);
    expect(draws(config, 22).players[0]).toMatchObject({ status: 'out', knockedOut: true, hand: [] });
    expect(draws(DEFAULT_CONFIG, 22).players[0].status).toBe('active');
  });
  it('a game stored before the option keeps the limit of 30', () => {
    const old: Partial<GameState['config']> = { ...DEFAULT_CONFIG };
    delete old.maxHand;
    expect(ruleConfigSchema.parse(old).maxHand).toBe(30);
    expect(draws(old as GameState['config'], 26).players[0].status).toBe('active');
    expect(draws(old as GameState['config'], 27).players[0].status).toBe('out');
  });
});

describe('time limit (RD24)', () => {
  it('is off by default and accepted up to an hour', () => {
    expect(DEFAULT_CONFIG.timeLimitMin).toBe(0);
    expect(mergeConfig({ timeLimitMin: 15 }).timeLimitMin).toBe(15);
    expect(() => mergeConfig({ timeLimitMin: 61 })).toThrow();
  });

  it('ends the game on the fewest cards', () => {
    const s = endOnTime(mk([hand('a', 3), hand('b', 2), hand('c', 4)]));
    expect(s).toMatchObject({ phase: 'gameOver', winnerId: 'p2' });
    expect(s.log.at(-1)).toMatchObject({ kind: 'win', text: WIN_TEXT.timeUp });
  });

  it('a stack in front of a player is paid first, so stalling does not dodge it', () => {
    const s = endOnTime(mk([hand('a', 1), hand('b', 3)], { pending: { total: 4, topValue: 4, source: 'blackDraw' } }));
    expect(s.winnerId).toBe('p2');
    expect(s.players[0].hand).toHaveLength(5);
  });

  it('an open duel or bomb is settled first', () => {
    expect(endOnTime(duelState(hand('a', 4), hand('b', 1))).winnerId).toBe('p3');
    const bomb = mk([hand('a', 2), hand('b', 1), hand('c', 1)], { phase: 'bombResponse', bombResponse: { bomberId: 'p1', pending: ['p2', 'p3'], bomberDraw: 0, endColor: 'red' } });
    expect(endOnTime(bomb).winnerId).toBe('p1');
  });

  it('never picks a player who is out, and leaves a finished game alone', () => {
    const gone = withPlayer(mk([hand('a', 1), hand('b', 3), hand('c', 2)]), 'p1', { status: 'out' });
    const over = endOnTime(gone);
    expect(over.winnerId).toBe('p3');
    expect(endOnTime(over)).toBe(over);
  });
});

describe('the duel names its winner', () => {
  const winLine = (s: GameState) => s.log.filter((e) => e.text.startsWith('won the duel')).map((e) => [e.actorId, e.text]);
  it('drawing, /2 and leaving all lose it', () => {
    const s = duelState(hand('a', 3), [C('half', 2, 'div', 'black'), ...hand('b', 3)]);
    const expected = [['p1', 'won the duel against p2']];
    expect(winLine(applyMove(s, { type: 'draw', playerId: 'p2' }))).toEqual(expected);
    expect(winLine(applyMove(s, { type: 'play', playerId: 'p2', cardIds: ['half'] }))).toEqual(expected);
    expect(winLine(forfeit(s, 'p2'))).toEqual(expected);
  });
});
