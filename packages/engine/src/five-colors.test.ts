import { describe, expect, it } from 'vitest';
import { botChooseMove } from './bot';
import { buildDeck, type Card } from './cards';
import { colorsOf, deckTotal, DEFAULT_CONFIG, mergeConfig, ruleConfigSchema } from './config';
import { applyMove } from './moves';
import { isMoveLegal } from './rules';
import { activeId, createGame, type GameState } from './state';
import { parseMove } from './types';

const FIVE = mergeConfig({ colors: 5 });
const seats = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `p${i}`, isBot: true }));

describe('fifth colour', () => {
  it('is off by default: four colours, 180 cards, no purple', () => {
    expect(colorsOf(DEFAULT_CONFIG)).toEqual(['red', 'green', 'blue', 'yellow']);
    const deck = buildDeck(DEFAULT_CONFIG.deck, colorsOf(DEFAULT_CONFIG));
    expect(deck).toHaveLength(180);
    expect(deck.some((c) => c.color === 'purple')).toBe(false);
  });

  it('adds a full purple set, and deckTotal agrees with the deck', () => {
    const deck = buildDeck(FIVE.deck, colorsOf(FIVE));
    expect(deck).toHaveLength(211);
    expect(deckTotal(FIVE.deck, FIVE.colors)).toBe(211);
    expect(deck.filter((c) => c.color === 'purple')).toHaveLength(31);
    expect(new Set(deck.map((c) => c.id)).size).toBe(211);
    expect(createGame(seats(2), FIVE, 's').drawPile).toHaveLength(211 - 15);
  });

  it('configs saved before the option read as four colours; only 4 and 5 are valid', () => {
    const old: Partial<typeof DEFAULT_CONFIG> = { ...DEFAULT_CONFIG };
    delete old.colors;
    expect(ruleConfigSchema.parse(old).colors).toBe(4);
    expect(colorsOf(old)).toHaveLength(4);
    expect(ruleConfigSchema.safeParse({ ...DEFAULT_CONFIG, colors: 6 }).success).toBe(false);
  });

  it('purple can be named only in a five-colour game', () => {
    const wild: Card = { id: 'w', color: 'black', kind: 'wild', value: null };
    const spare: Card = { id: 'k', color: 'red', kind: 'number', value: 1 };
    const withWild = (s: GameState): GameState => ({ ...s, players: s.players.map((p, i) => (i === 0 ? { ...p, hand: [wild, spare] } : p)) });
    const move = parseMove({ type: 'play', playerId: 'p0', cardIds: ['w'], chosenColor: 'purple' })!;
    const five = withWild(createGame(seats(2), FIVE, 's'));
    expect(isMoveLegal(five, move)).toEqual({ ok: true });
    expect(applyMove(five, move).currentColor).toBe('purple');
    expect(isMoveLegal(withWild(createGame(seats(2), DEFAULT_CONFIG, 's')), move)).toMatchObject({ ok: false, code: 'invalidColor' });
  });

  it.each([['four', DEFAULT_CONFIG], ['five', FIVE]] as const)('bots only make legal moves and games end (%s colours)', (_name, config) => {
    for (let g = 0; g < 40; g++) {
      let s = createGame(seats(4), config, `fc-${g}`);
      let moves = 0;
      while (s.phase !== 'gameOver' && moves++ < 3000) {
        const move = botChooseMove(s, activeId(s)!);
        const legal = isMoveLegal(s, move);
        expect(legal, JSON.stringify({ g, move, legal })).toEqual({ ok: true });
        s = applyMove(s, move);
      }
      expect(s.phase).toBe('gameOver');
    }
  });
});
