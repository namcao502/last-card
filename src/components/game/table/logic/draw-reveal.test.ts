import { describe, expect, it } from 'vitest';
import type { Card, LogEntry } from '@last-card/engine';
import { newDrawReveals } from './draw-reveal';

const card = (id: string): Card => ({ id, color: 'red', kind: 'number', value: 1 });
const entry = (seq: number, over: Partial<LogEntry>): LogEntry => (
  { seq, actorId: 'bob', actorName: 'Bob', kind: 'system', text: '', ...over }
);

describe('newDrawReveals', () => {
  it('penaltyDraw_AfterLastSeq_Revealed', () => {
    const log = [entry(1, { kind: 'draw', cards: [card('a'), card('b')] })];
    expect(newDrawReveals(log, 0)).toEqual([{ seq: 1, playerId: 'bob', playerName: 'Bob', cards: [card('a'), card('b')] }]);
  });
  it('alreadySeen_Skipped', () => {
    expect(newDrawReveals([entry(1, { kind: 'draw', cards: [card('a')] })], 1)).toEqual([]);
  });
  it('voluntaryDraw_NoCards_Skipped', () => {
    expect(newDrawReveals([entry(2, { kind: 'draw', drawCount: 1 })], 0)).toEqual([]);
  });
  it('playedCards_NotRevealedAsDraw', () => {
    expect(newDrawReveals([entry(2, { kind: 'play', cards: [card('a')] })], 0)).toEqual([]);
  });
  it('divDetailLine_Revealed', () => {
    expect(newDrawReveals([entry(3, { detail: true, cards: [card('a')] })], 0)).toHaveLength(1);
  });
  it('emptyPileDraw_Skipped', () => {
    expect(newDrawReveals([entry(3, { kind: 'draw', cards: [] })], 0)).toEqual([]);
  });
});
