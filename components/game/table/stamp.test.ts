import { describe, expect, it } from 'vitest';
import type { Card, CardColor, CardKind, LogEntry } from '@last-card/engine';
import { vi } from '@/lib/i18n/vi';
import { stampFor } from './stamp';

const card = (id: string, color: CardColor, kind: CardKind, value: number | null): Card => ({ id, color, kind, value });
const play = (cards: Card[], extra: Partial<LogEntry> = {}): LogEntry => (
  { seq: 1, actorId: 'a', actorName: 'A', kind: 'play', text: '', cards, ...extra }
);

describe('stampFor', () => {
  it('stampFor_Bomb', () => {
    expect(stampFor(play([card('1', 'black', 'bomb', 4)]), vi)).toEqual({ text: 'Bom!', color: 'black' });
  });
  it('stampFor_RunOfThree', () => {
    const cards = [card('1', 'red', 'number', 3), card('2', 'red', 'number', 4), card('3', 'red', 'number', 5)];
    expect(stampFor(play(cards), vi)).toEqual({ text: 'Sảnh!', color: 'red' });
  });
  it('stampFor_Pair', () => {
    const cards = [card('1', 'blue', 'number', 7), card('2', 'green', 'number', 7)];
    expect(stampFor(play(cards), vi)).toEqual({ text: 'Đôi!', color: 'blue' });
  });
  it('stampFor_MultSet', () => {
    const cards = [card('1', 'yellow', 'number', 5), card('2', 'black', 'mult', 2)];
    expect(stampFor(play(cards), vi)).toEqual({ text: 'x2!', color: 'yellow' });
  });
  it('stampFor_DrawFour', () => {
    expect(stampFor(play([card('1', 'green', 'draw', 4)]), vi)).toEqual({ text: '+4', color: 'green' });
    expect(stampFor(play([card('1', 'black', 'draw', 6)]), vi)).toEqual({ text: '+6', color: 'black' });
  });
  it('stampFor_DrawTwo', () => {
    expect(stampFor(play([card('1', 'green', 'draw', 2)]), vi)).toBeNull();
  });
  it('stampFor_SingleNumber', () => {
    expect(stampFor(play([card('1', 'red', 'number', 5)]), vi)).toBeNull();
  });
  it('stampFor_ChosenColor', () => {
    const e = play([card('1', 'black', 'wild', null)], { chosenColor: 'green' });
    expect(stampFor(e, vi)).toEqual({ text: 'Xanh lá', color: 'green' });
  });
  it('stampFor_DrawEntry', () => {
    expect(stampFor({ seq: 2, actorId: 'a', actorName: 'A', kind: 'draw', text: '', drawCount: 1 }, vi)).toBeNull();
  });
  it('stampFor_DetailEntry', () => {
    expect(stampFor(play([card('1', 'black', 'bomb', 4)], { detail: true }), vi)).toBeNull();
  });
});
