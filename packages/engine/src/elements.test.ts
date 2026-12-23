import { describe, expect, it } from 'vitest';
import { botChooseMove } from './bot';
import { buildDeck, type Card, type CardColor } from './cards';
import { deckTotal, mergeConfig, ruleConfigSchema, DEFAULT_CONFIG, type RuleConfig } from './config';
import { colorsOf, ELEMENT_COLORS, generates, overcomes } from './elements';
import { applyMove } from './moves';
import { getPlayableCards, isMoveLegal } from './rules';
import { activeId, createGame, type GameState, type PlayerState } from './state';
import { parseMove } from './types';

const C = (id: string, color: CardColor, value: number | null = 1, kind: Card['kind'] = 'number'): Card => ({ id, color, kind, value });
const BOTH = mergeConfig({ elements: { generate: true, overcome: true } });
const PLAIN5 = mergeConfig({ elements: { generate: false, overcome: false } });

/** p1 to act on a green 7 (Wood) unless overridden. */
function mk(config: RuleConfig, hand: Card[], over: Partial<GameState> = {}): GameState {
  const player = (id: string, cards: Card[]): PlayerState => ({ id, name: id, isBot: false, connected: true, status: 'active', hand: cards });
  return {
    phase: 'playing', config,
    players: [player('p1', hand), player('p2', [C('b1', 'blue', 2), C('b2', 'blue', 3)]), player('p3', [C('c1', 'blue', 4), C('c2', 'blue', 5)])],
    drawPile: Array.from({ length: 40 }, (_, i) => C(`d${i}`, 'blue', 0)),
    discardPile: [C('under', 'green', 3), C('top', 'green', 7)], currentColor: 'green', colorLocked: false, turnIndex: 0, direction: 1,
    pending: null, pendingUntil: null, duel: null, bombResponse: null, goAgain: false, drawnPlayable: null, winnerId: null,
    seed: 's', log: [], chainId: 0, eventSeq: 0, ...over,
  };
}
const play = (...cardIds: string[]) => ({ type: 'play' as const, playerId: 'p1', cardIds });
const spare = C('spare', 'blue', 9);

describe('the five elements', () => {
  it('each generates one and overcomes another, in the traditional cycles', () => {
    expect(ELEMENT_COLORS.map((c) => generates(c))).toHaveLength(5);
    // Wood -> Fire -> Earth -> Metal -> Water -> Wood
    expect((['green', 'red', 'yellow', 'white', 'blue'] as const).map(generates)).toEqual(['red', 'yellow', 'white', 'blue', 'green']);
    // Wood > Earth > Water > Fire > Metal > Wood
    expect((['green', 'yellow', 'blue', 'red', 'white'] as const).map(overcomes)).toEqual(['yellow', 'blue', 'red', 'white', 'green']);
  });
});

describe('config and deck', () => {
  it('is off by default: four colours, 180 cards', () => {
    expect(DEFAULT_CONFIG.elements).toBeUndefined();
    expect(colorsOf(DEFAULT_CONFIG)).toHaveLength(4);
    expect(buildDeck(DEFAULT_CONFIG.deck).some((c) => c.color === 'white')).toBe(false);
  });
  it('adds one more colour of cards, and deckTotal agrees with the deck', () => {
    const deck = buildDeck(BOTH.deck, colorsOf(BOTH));
    expect(deck).toHaveLength(211);
    expect(deckTotal(BOTH.deck, colorsOf(BOTH).length)).toBe(211);
    expect(deck.filter((c) => c.color === 'white')).toHaveLength(31);
    expect(createGame([{ id: 'a', name: 'a', isBot: true }, { id: 'b', name: 'b', isBot: true }], BOTH, 's').drawPile).toHaveLength(211 - 15);
  });
  it('keeps the option through validation, and old configs stay valid without it', () => {
    expect(ruleConfigSchema.parse(BOTH).elements).toEqual({ generate: true, overcome: true });
    expect(ruleConfigSchema.safeParse(DEFAULT_CONFIG).success).toBe(true);
  });
});

describe('choosing a colour', () => {
  it('Metal can be named only in a five-element game', () => {
    const wild = [C('w', 'black', null, 'wild'), spare];
    const move = { ...play('w'), chosenColor: 'white' as const };
    expect(parseMove(move)).toEqual(move);
    expect(isMoveLegal(mk(PLAIN5, wild), move)).toEqual({ ok: true });
    expect(isMoveLegal(mk(DEFAULT_CONFIG, wild), move)).toMatchObject({ ok: false, code: 'invalidColor' });
  });
});

describe('generate', () => {
  const fire = [C('f', 'red', 2), spare];
  it('lets the generated element follow, and it becomes the active colour', () => {
    const s = mk(BOTH, fire);
    expect(getPlayableCards(s, 'p1').map((c) => c.id)).toEqual(['f']);
    expect(applyMove(s, play('f')).currentColor).toBe('red');
  });
  it('covers coloured specials too', () => {
    expect(isMoveLegal(mk(BOTH, [C('k', 'red', null, 'skip'), spare]), play('k'))).toEqual({ ok: true });
  });
  it('is one-way, and off without the option', () => {
    expect(isMoveLegal(mk(BOTH, [C('g', 'blue', 2), spare]), play('g')).ok).toBe(false); // Water makes Wood, not back
    expect(isMoveLegal(mk(PLAIN5, fire), play('f')).ok).toBe(false);
    expect(isMoveLegal(mk(DEFAULT_CONFIG, fire), play('f')).ok).toBe(false);
  });
  it('does not open a colour lock', () => {
    expect(isMoveLegal(mk(BOTH, fire, { colorLocked: true }), play('f')).ok).toBe(false);
  });
  it('does not widen a play-again chain, for players or bots', () => {
    const s = mk(BOTH, fire, { goAgain: true, discardPile: [C('u', 'green', 1), C('top', 'green', null, 'playAgain')] });
    expect(isMoveLegal(s, play('f'))).toMatchObject({ ok: false, code: 'mustContinueColor' });
    expect(getPlayableCards(s, 'p1')).toEqual([]);
  });
});

describe('overcome', () => {
  const metal7 = [C('m', 'white', 7), spare];
  const hands = (s: GameState) => s.players.map((p) => p.hand.length);
  it('a same-number card that overcomes the colour makes the next player draw 1, who still plays', () => {
    const r = applyMove(mk(BOTH, metal7), play('m'));
    expect(hands(r)).toEqual([1, 3, 2]);
    expect(activeId(r)).toBe('p2');
    expect(r.currentColor).toBe('white');
    expect(r.log.find((e) => e.kind === 'draw')).toMatchObject({ actorId: 'p2', drawCount: 1 });
    expect(r.log.some((e) => e.kind === 'draw' && e.cards)).toBe(false); // the drawn card stays secret
  });
  it('follows the table direction', () => {
    expect(hands(applyMove(mk(BOTH, metal7, { direction: -1 }), play('m')))).toEqual([1, 2, 3]);
  });
  it('does not trigger for another colour of the same number, or without the option', () => {
    expect(hands(applyMove(mk(BOTH, [C('y', 'yellow', 7), spare]), play('y')))).toEqual([1, 2, 2]); // Wood overcomes Earth, not back
    expect(hands(applyMove(mk(PLAIN5, metal7), play('m')))).toEqual([1, 2, 2]);
  });
  it('is not playable on its own: a different number is still refused', () => {
    expect(isMoveLegal(mk(BOTH, [C('m', 'white', 6), spare]), play('m')).ok).toBe(false);
  });
  it('a winning card ends the game without the draw', () => {
    const r = applyMove(mk(BOTH, [C('m', 'white', 7)]), play('m'));
    expect(r.winnerId).toBe('p1');
    expect(hands(r)).toEqual([0, 2, 2]);
  });
  it('skips a player the draw knocks out', () => {
    const s = mk(BOTH, metal7);
    const full = Array.from({ length: 30 }, (_, i) => C(`x${i}`, 'blue', 1));
    const r = applyMove({ ...s, players: s.players.map((p) => (p.id === 'p2' ? { ...p, hand: full } : p)) }, play('m'));
    expect(r.players[1].status).toBe('out');
    expect(activeId(r)).toBe('p3');
  });
});

describe('bots', () => {
  it('prefer the overcoming card, and name a colour they can follow', () => {
    expect(botChooseMove(mk(BOTH, [C('g', 'green', 1), C('m', 'white', 7), spare]), 'p1')).toMatchObject({ cardIds: ['m'] });
    // Yellow alone is most common, but red is followed by red and yellow cards.
    const hand = [C('w', 'black', null, 'wild'), C('y1', 'yellow', 1), C('y2', 'yellow', 2), C('r1', 'red', 3)];
    expect(botChooseMove(mk(BOTH, hand, { colorLocked: true, currentColor: 'blue' }), 'p1')).toMatchObject({ cardIds: ['w'], chosenColor: 'red' });
  });
  it.each([['four colours', DEFAULT_CONFIG], ['five colours', PLAIN5], ['both rules', BOTH]] as const)('only make legal moves, and games end (%s)', (_name, config) => {
    for (let g = 0; g < 40; g++) {
      let s = createGame(['a', 'b', 'c', 'd'].map((id) => ({ id, name: id, isBot: true })), config, `el-${g}`);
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
