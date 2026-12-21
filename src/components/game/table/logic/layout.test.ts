import { describe, expect, it } from 'vitest';
import { handStep } from './layout';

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
