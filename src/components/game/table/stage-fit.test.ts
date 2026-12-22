import { describe, expect, it } from 'vitest';
import { stageFit } from './Stage';

describe('stageFit', () => {
  it('stageFit_Phone_KeepsBaseLayout', () => {
    expect(stageFit(390, 844)).toBeNull();
  });

  it('stageFit_ShortWindow_KeepsBaseLayout', () => {
    expect(stageFit(1000, 700)).toBeNull();
  });

  it('stageFit_FullHd_ScalesToHeightAndWidensToAspectCap', () => {
    const fit = stageFit(1920, 1080)!;
    expect(fit.zoom).toBeCloseTo((1080 * 0.97) / 760);
    expect(fit.width).toBe(760 * 1.6);
  });

  it('stageFit_NarrowTallWindow_ScalesToWidth', () => {
    const fit = stageFit(1200, 1400)!;
    expect(fit.zoom).toBeCloseTo(1200 / 980);
    expect(fit.width).toBeCloseTo(980);
  });

  it('stageFit_PhoneLandscape_ScalesDownToHeight', () => {
    const fit = stageFit(844, 390)!;
    expect(fit.zoom).toBeCloseTo((390 * 0.97) / 760);
    expect(fit.width).toBe(760 * 1.6);
  });
});
