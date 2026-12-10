import type { Card, CardKind } from './cards';

export type ColorChoice = 'always' | 'whenBlack' | 'never';

export interface CardTraits {
  name: string;              // log name for non-number, non-draw kinds (cardName keeps its number/draw formats)
  points: number | 'value';  // 'value' = card.value (number, draw, reverseDraw)
  colorChoice: ColorChoice;  // wild/drawUntilColor/duel/bomb 'always'; draw 'whenBlack' (RD1)
  targeted: boolean;         // duel, eye, swap, steal, gift
  drawLike: boolean;         // draw, reverseDraw: both stack as a plain +draw (RD13)
  stackOnly: boolean;        // mult, div: only on a pending draw stack
  ownMove: boolean;          // shield, counter: played via their own move type
}

const base: CardTraits = {
  name: '', points: 20, colorChoice: 'never', targeted: false, drawLike: false, stackOnly: false, ownMove: false,
};

/** Single source of truth for per-kind facts. A new CardKind is a type error until it has a row. */
export const CARD_TRAITS: Record<CardKind, CardTraits> = {
  number: { ...base, name: 'number', points: 'value' },
  draw: { ...base, name: 'draw', points: 'value', colorChoice: 'whenBlack', drawLike: true },
  reverseDraw: { ...base, name: 'Reverse', points: 'value', drawLike: true },
  playAgain: { ...base, name: 'Play again' },
  skip: { ...base, name: 'Skip' },
  minus: { ...base, name: 'Minus' },
  mult: { ...base, name: 'x2', stackOnly: true },
  div: { ...base, name: '/2', stackOnly: true },
  duel: { ...base, name: 'Duel', points: 50, colorChoice: 'always', targeted: true },
  bomb: { ...base, name: 'Bomb', points: 50, colorChoice: 'always' },
  recycle: { ...base, name: 'Recycle', points: 50 },
  eye: { ...base, name: 'Eye', points: 50, targeted: true },
  swap: { ...base, name: 'Swap', points: 50, targeted: true },
  steal: { ...base, name: 'Steal', points: 50, targeted: true },
  gift: { ...base, name: 'Gift', points: 50, targeted: true },
  drawUntilColor: { ...base, name: 'Draw-until-color', points: 50, colorChoice: 'always' },
  shield: { ...base, name: 'Shield', ownMove: true },
  counter: { ...base, name: 'Counter', ownMove: true },
  wild: { ...base, name: 'Wild', points: 50, colorChoice: 'always' },
};

/** Cards that require the player to choose the active color (RD1). */
export function needsColor(card: Card): boolean {
  const choice = CARD_TRAITS[card.kind].colorChoice;
  return choice === 'always' || (choice === 'whenBlack' && card.color === 'black');
}

export const isTargeted = (card: Card): boolean => CARD_TRAITS[card.kind].targeted;

// A reverseDraw (+4/+10) stacks like a plain +draw of the same value; it only differs in flipping
// direction when applied (RD13).
export const isDrawLike = (card: Card): boolean => CARD_TRAITS[card.kind].drawLike;
