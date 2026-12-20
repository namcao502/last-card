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
    expect(stampFor(play(cards), vi)).toBeNull();
  });
  it('stampFor_MultSet', () => {
    const cards = [card('1', 'yellow', 'number', 5), card('2', 'black', 'mult', 2)];
    expect(stampFor(play(cards), vi)).toBeNull();
  });
  it('stampFor_DrawFour', () => {
    expect(stampFor(play([card('1', 'green', 'draw', 4)]), vi)).toBeNull();
    expect(stampFor(play([card('1', 'black', 'draw', 6)]), vi)).toBeNull();
  });
  it('stampFor_DrawTen', () => {
    expect(stampFor(play([card('1', 'red', 'draw', 10)]), vi)).toEqual({ text: '+10', color: 'red' });
  });
  it('stampFor_DrawTwo', () => {
    expect(stampFor(play([card('1', 'green', 'draw', 2)]), vi)).toBeNull();
  });
  it('stampFor_SingleNumber', () => {
    expect(stampFor(play([card('1', 'red', 'number', 5)]), vi)).toBeNull();
  });
  it('stampFor_ChosenColor', () => {
    const e = play([card('1', 'black', 'wild', null)], { chosenColor: 'green' });
    expect(stampFor(e, vi)).toBeNull();
  });
  it('stampFor_DrawEntry', () => {
    expect(stampFor({ seq: 2, actorId: 'a', actorName: 'A', kind: 'draw', text: '', drawCount: 1 }, vi)).toBeNull();
  });
  it('stampFor_DetailEntry', () => {
    expect(stampFor(play([card('1', 'black', 'bomb', 4)], { detail: true }), vi)).toBeNull();
  });
  it.each([
    ['duel', 'Đấu tay đôi!'],
    ['swap', 'Đổi bài!'],
    ['steal', 'Cướp!'],
  ] as [CardKind, string][])('stampFor_Special_%s', (kind, text) => {
    expect(stampFor(play([card('1', 'black', kind, null)]), vi)).toEqual({ text, color: 'black' });
  });
  it('stampFor_ShieldAndCounterMoves', () => {
    const move = (kind: LogEntry['kind']): LogEntry => ({ seq: 3, actorId: 'a', actorName: 'A', kind, text: '' });
    expect(stampFor(move('shield'), vi)).toEqual({ text: 'Khiên!', color: 'black' });
    expect(stampFor(move('counter'), vi)).toEqual({ text: 'Phản!', color: 'black' });
  });
});
