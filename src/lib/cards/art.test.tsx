import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { buildDeck, DEFAULT_DECK, type Card } from '@last-card/engine';
import { CardArt, hasCardArt } from './art';

const deck = buildDeck(DEFAULT_DECK);
const svg = (card: Card) => renderToStaticMarkup(<CardArt card={card} />);
const find = (kind: Card['kind'], value: number | null, black: boolean) =>
  deck.find((c) => c.kind === kind && c.value === value && (c.color === 'black') === black)!;

describe('card art', () => {
  it('CardArt_EveryActionCardHasAPicture_NumbersDoNot', () => {
    for (const card of deck) {
      expect(hasCardArt(card), card.kind).toBe(card.kind !== 'number');
      expect(svg(card).startsWith('<svg'), card.kind).toBe(card.kind !== 'number');
    }
  });
  it('CardArt_Draw_ShowsAsManyCardsAsItAdds', () => {
    const cards = (card: Card) => svg(card).match(/<g transform="rotate/g)?.length;
    for (const value of [2, 4, 6, 8, 10]) expect(cards(find('draw', value, true))).toBe(value);
    expect(cards(find('reverseDraw', 10, true))).toBe(10);
  });
  it('CardArt_ColouredCard_UsesNoOtherDeckColour', () => {
    const red = { ...find('draw', 4, false), color: 'red' } as Card;
    expect(svg(red)).toContain('--color-lc-red');
    expect(svg(red)).not.toMatch(/--color-lc-(green|blue|yellow|purple)/);
  });
});
