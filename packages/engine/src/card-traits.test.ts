import { describe, it, expect } from 'vitest';
import { CARD_TRAITS, needsColor, isTargeted, isDrawLike } from './card-traits';
import { cardName, cardPoints, type Card, type CardKind } from './cards';

const card = (kind: CardKind, color: Card['color'], value: number | null = null): Card => ({ id: 'x', kind, color, value });

describe('card traits', () => {
  it('needsColor_BlackDraw_True', () => {
    expect(needsColor(card('draw', 'black', 4))).toBe(true);
  });
  it('needsColor_ColoredDraw_False', () => {
    expect(needsColor(card('draw', 'red', 4))).toBe(false);
  });
  it('needsColor_Wild_True', () => {
    expect(needsColor(card('wild', 'black'))).toBe(true);
  });
  it('needsColor_NumberAndSkip_False', () => {
    expect(needsColor(card('number', 'red', 3))).toBe(false);
    expect(needsColor(card('skip', 'blue'))).toBe(false);
  });
  it('isTargeted_MatchesPreviousSet', () => {
    const targeted = (Object.keys(CARD_TRAITS) as CardKind[]).filter(k => isTargeted(card(k, 'black')));
    expect(targeted.sort()).toEqual(['duel', 'eye', 'gift', 'steal', 'swap']);
  });
  it('isDrawLike_DrawAndReverseDraw', () => {
    const drawLike = (Object.keys(CARD_TRAITS) as CardKind[]).filter(k => isDrawLike(card(k, 'black')));
    expect(drawLike.sort()).toEqual(['draw', 'reverseDraw']);
  });
  it('stackOnlyAndOwnMove_MatchPreviousGroups', () => {
    const kinds = Object.keys(CARD_TRAITS) as CardKind[];
    expect(kinds.filter(k => CARD_TRAITS[k].stackOnly).sort()).toEqual(['div', 'mult']);
    expect(kinds.filter(k => CARD_TRAITS[k].ownMove).sort()).toEqual(['counter', 'shield']);
  });
  it('cardPoints_MatchesPreviousTable', () => {
    const samples: [Card, number][] = [
      [card('number', 'red', 7), 7], [card('draw', 'red', 4), 4], [card('reverseDraw', 'black', 10), 10],
      [card('duel', 'black', 4), 50], [card('bomb', 'black', 4), 50], [card('wild', 'black'), 50],
      [card('recycle', 'black'), 50], [card('swap', 'black'), 50], [card('eye', 'black'), 50],
      [card('steal', 'black'), 50], [card('gift', 'black'), 50], [card('drawUntilColor', 'black'), 50],
      [card('skip', 'red'), 20], [card('playAgain', 'red'), 20], [card('minus', 'red'), 20],
      [card('mult', 'black', 2), 20], [card('div', 'black', 2), 20], [card('shield', 'black'), 20],
      [card('counter', 'black'), 20],
    ];
    expect(samples.length).toBe(Object.keys(CARD_TRAITS).length);
    for (const [c, pts] of samples) expect(cardPoints(c), c.kind).toBe(pts);
  });
  it('cardName_MatchesPreviousNames', () => {
    expect(cardName(card('number', 'red', 5))).toBe('Red 5');
    expect(cardName(card('draw', 'black', 2))).toBe('+2');
    expect(cardName(card('reverseDraw', 'black', 4))).toBe('Reverse +4');
    expect(cardName(card('mult', 'black', 2))).toBe('x2');
    expect(cardName(card('div', 'black', 2))).toBe('/2');
    expect(cardName(card('playAgain', 'red'))).toBe('Play again');
    expect(cardName(card('drawUntilColor', 'black'))).toBe('Draw-until-color');
  });
});
