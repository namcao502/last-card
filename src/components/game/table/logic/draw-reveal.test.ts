import { describe, expect, it } from 'vitest';
import type { Card, LogEntry } from '@last-card/engine';
import { newDrawReveals, placeReveal, revealGrid, revealStep } from './draw-reveal';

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

describe('revealGrid', () => {
  it('SmallDraws_OneRow_TenCards_TwoEvenRows', () => {
    expect(revealGrid(1, false)).toMatchObject({ cols: 1, rows: 1 });
    expect(revealGrid(6, false)).toMatchObject({ cols: 6, rows: 1 });
    expect(revealGrid(10, false)).toMatchObject({ cols: 5, rows: 2, shown: 10, hidden: 0 });
  });
  it('Phone_TenCards_OneOverlappedRow', () => {
    expect(revealGrid(10, true)).toMatchObject({ cols: 10, rows: 1 });
    expect(revealStep(10, 350)).toBeCloseTo(310 / 9);
    expect(revealStep(3, 350)).toBe(45);
  });
  it('HugeDraw_CappedWithAPlusTile', () => {
    expect(revealGrid(24, true)).toEqual({ cols: 8, rows: 3, shown: 24, hidden: 0 });
    expect(revealGrid(30, false)).toEqual({ cols: 8, rows: 3, shown: 23, hidden: 7 });
  });
});

describe('placeReveal', () => {
  const bubble = { w: 240, h: 160 };
  const wide = { bubble, boxW: 980, compact: false, trayBottom: 0 };
  it('RoomOverhead_AboveTheSeat_KeptInsideTheBox', () => {
    const at = placeReveal({ ...wide, seat: { x: 100, y: 400 } });
    expect(at.side).toBe('above');
    expect(100 + at.x).toBeGreaterThanOrEqual(0);
    expect(at.y + bubble.h).toBeLessThan(0);
  });
  it('TopSeat_Wide_Beside_NeverOffTheTop', () => {
    const at = placeReveal({ ...wide, seat: { x: 490, y: 50 } });
    expect(at.side).toBe('beside');
    expect(50 + at.y).toBeGreaterThanOrEqual(0);
  });
  it('TopSeat_OnTheRight_FlipsToTheLeft', () => {
    const at = placeReveal({ ...wide, seat: { x: 800, y: 50 } });
    expect(at.x + bubble.w).toBeLessThan(0);
  });
  it('LowSeat_NarrowTable_HugeDraw_RestsAgainstTheTopEdge', () => {
    const at = placeReveal({ ...wide, bubble: { w: 285, h: 400 }, boxW: 320, seat: { x: 40, y: 340 } });
    expect(at.side).toBe('above');
    expect(340 + at.y).toBe(8);
  });
  it('AnySeat_Phone_CentredUnderTheTray', () => {
    for (const seat of [{ x: 180, y: 90 }, { x: 40, y: 380 }]) {
      const at = placeReveal({ bubble, boxW: 360, compact: true, seat, trayBottom: 390 });
      expect(at.side).toBe('under-tray');
      expect({ x: seat.x + at.x, y: seat.y + at.y }).toEqual({ x: 60, y: 390 });
    }
  });
});
