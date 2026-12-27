import { describe, expect, it } from 'vitest';
import { handRows, handStep } from './layout';

describe('handStep', () => {
  it('caps at 0.66 * cardW for few cards', () => {
    expect(handStep(3, 100, 1000)).toBeCloseTo(66);
  });
  it('shrinks with many cards', () => {
    expect(handStep(20, 100, 700)).toBeCloseTo(600 / 19);
  });
  it('returns cardW for 0 or 1 card', () => {
    expect(handStep(1, 100, 700)).toBe(100);
    expect(handStep(0, 100, 700)).toBe(100);
  });
});

describe('handRows', () => {
  it('handRows_ShortHand_OneRow', () => {
    expect(handRows(7, 84, 300, 3)).toEqual({ rows: 1, perRow: 7, step: 36 });
    expect(handRows(0, 84, 300, 3).perRow).toBe(1);
  });
  it('handRows_LongHandOnAPhone_SplitsUntilTheCornersShow', () => {
    expect(handRows(12, 84, 300, 3).perRow).toBe(6);
    expect(handRows(24, 84, 300, 3).perRow).toBe(8);
    expect(handRows(24, 84, 300, 3).step).toBeGreaterThan(84 * 0.34);
  });
  it('handRows_MaxRows_IsNeverExceeded', () => {
    expect(handRows(30, 84, 300, 2).perRow).toBe(15);
    expect(handRows(25, 110, 690, 2)).toEqual({ rows: 2, perRow: 13, step: 580 / 12 });
  });
});
