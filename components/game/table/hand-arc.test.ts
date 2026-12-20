import { describe, expect, it } from 'vitest';
import { arcPose } from './hand-arc';

describe('arcPose', () => {
  it('arcPose_SingleCardIsFlat', () => {
    expect(arcPose(0, 1)).toEqual({ rotate: 0, y: 0 });
  });

  it('arcPose_IsSymmetric', () => {
    for (const n of [2, 5, 8]) {
      for (let i = 0; i < n; i++) {
        const a = arcPose(i, n);
        const b = arcPose(n - 1 - i, n);
        expect(a.rotate).toBeCloseTo(-b.rotate);
        expect(a.y).toBeCloseTo(b.y);
      }
    }
  });

  it('arcPose_MiddleIsHighestAndUnrotated', () => {
    const mid = arcPose(2, 5);
    expect(mid.rotate).toBeCloseTo(0);
    for (const i of [0, 1, 3, 4]) expect(arcPose(i, 5).y).toBeGreaterThan(mid.y);
  });

  it('arcPose_CapsTheEdgeAngle', () => {
    for (let i = 0; i < 20; i++) expect(Math.abs(arcPose(i, 20).rotate)).toBeLessThanOrEqual(14);
  });

  it('arcPose_NearlyFlat_SmallTiltAndDrop', () => {
    // A near-straight row keeps every card's corner index upright and readable.
    for (let i = 0; i < 20; i++) {
      expect(Math.abs(arcPose(i, 20).rotate)).toBeLessThanOrEqual(5);
      expect(arcPose(i, 20).y).toBeLessThanOrEqual(8);
    }
  });
});
