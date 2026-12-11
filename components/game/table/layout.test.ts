import { describe, expect, it } from 'vitest';
import { archSeatPos, handStep } from './layout';

describe('archSeatPos', () => {
  it('matches the mockup anchors', () => {
    const one = archSeatPos(0, 1);
    expect(one.left).toBeCloseTo(50, 0);
    expect(one.top).toBeCloseTo(13, 0);
    const [l, r] = [archSeatPos(0, 2), archSeatPos(1, 2)];
    expect(l.left).toBeCloseTo(16, 0);
    expect(l.top).toBeCloseTo(40, 0);
    expect(r.left).toBeCloseTo(84, 0);
    expect(r.top).toBeCloseTo(40, 0);
    expect(archSeatPos(1, 3).left).toBeCloseTo(50, 0);
    expect(archSeatPos(1, 3).top).toBeCloseTo(13, 0);
  });

  it('compact arch keeps the top seat and lifts the side seats', () => {
    expect(archSeatPos(1, 3, true).top).toBeCloseTo(13, 0);
    expect(archSeatPos(0, 3, true).top).toBeLessThan(archSeatPos(0, 3).top);
    expect(archSeatPos(0, 3, true).left).toBeCloseTo(12, 0);
  });

  it('stays in 0-100 and mirrors around left=50 for n=1..5', () => {
    for (let n = 1; n <= 5; n++) {
      for (let k = 0; k < n; k++) {
        const p = archSeatPos(k, n), m = archSeatPos(n - 1 - k, n);
        expect(p.left).toBeGreaterThanOrEqual(0);
        expect(p.left).toBeLessThanOrEqual(100);
        expect(p.top).toBeGreaterThanOrEqual(0);
        expect(p.top).toBeLessThanOrEqual(100);
        expect(p.left + m.left).toBeCloseTo(100, 5);
        expect(p.top).toBeCloseTo(m.top, 5);
      }
    }
  });
});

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
