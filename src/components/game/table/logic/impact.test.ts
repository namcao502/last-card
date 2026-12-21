import { describe, expect, it } from 'vitest';
import { impactTier, impactSpec, stackGrowth, stackHeat } from './impact';

describe('impactTier', () => {
  it('impactTier_NoGrowth_IsNone', () => {
    expect(impactTier(0)).toBe(0);
    expect(impactTier(-4)).toBe(0);
  });

  it('impactTier_ScalesWithTheCardsAdded', () => {
    expect(impactTier(2)).toBe(1);     // +2
    expect(impactTier(4)).toBe(2);     // +4
    expect(impactTier(6)).toBe(3);     // +6
    expect(impactTier(8)).toBe(3);     // +8, or +4 with x2
    expect(impactTier(10)).toBe(4);    // +10
    expect(impactTier(20)).toBe(4);    // +10 with x2
  });
});

describe('impactSpec', () => {
  it('impactSpec_GetsHeavierPerTier', () => {
    const specs = ([1, 2, 3, 4] as const).map(impactSpec);
    for (let i = 1; i < specs.length; i++) {
      expect(specs[i].shakePx).toBeGreaterThan(specs[i - 1].shakePx);
      expect(specs[i].dropScale).toBeGreaterThan(specs[i - 1].dropScale);
    }
  });

  it('impactSpec_OnlyTheTopTiersCrackAndFlash', () => {
    expect(impactSpec(1)).toMatchObject({ rings: 0, cracks: false, flash: false });
    expect(impactSpec(2)).toMatchObject({ rings: 1, cracks: false, flash: false });
    expect(impactSpec(3)).toMatchObject({ rings: 1, cracks: false, flash: false });
    expect(impactSpec(4)).toMatchObject({ rings: 2, cracks: true, flash: true });
  });
});

describe('stackHeat', () => {
  it('stackHeat_WarmsUpWithTheTotal', () => {
    expect(stackHeat(2)).toBe('calm');
    expect(stackHeat(4)).toBe('calm');
    expect(stackHeat(5)).toBe('warm');
    expect(stackHeat(10)).toBe('hot');
    expect(stackHeat(19)).toBe('hot');
    expect(stackHeat(20)).toBe('blazing');
  });
});

describe('stackGrowth', () => {
  it('stackGrowth_StackGrew_IsTheDifference', () => {
    expect(stackGrowth(6, 10)).toBe(4);
    expect(stackGrowth(0, 2)).toBe(2);
  });

  it('stackGrowth_DrawnOrUnchanged_IsZero', () => {
    expect(stackGrowth(10, 0)).toBe(0);
    expect(stackGrowth(6, 6)).toBe(0);
  });

  it('stackGrowth_ResolvedAndReopenedInOneUpdate_IsTheNewStack', () => {
    // A +10 was drawn and a duel opened +4 before the next render: a stack never shrinks, so it is new.
    expect(stackGrowth(10, 4)).toBe(4);
  });
});
