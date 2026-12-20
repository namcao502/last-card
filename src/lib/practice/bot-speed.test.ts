import { describe, expect, it } from 'vitest';
import { botDelayMs, parseBots, parseSpeed, type BotSpeed } from './bot-speed';

const RANGES: Record<BotSpeed, [number, number]> = {
  slow: [2200, 2800],
  normal: [1400, 1900],
  fast: [800, 1000],
};

describe('botDelayMs', () => {
  for (const speed of Object.keys(RANGES) as BotSpeed[]) {
    const [min, max] = RANGES[speed];
    it(`${speed}_RandomZero_IsMin`, () => {
      expect(botDelayMs(speed, () => 0)).toBe(min);
    });
    it(`${speed}_RandomNearOne_StaysBelowMax`, () => {
      const ms = botDelayMs(speed, () => 0.999);
      expect(ms).toBeGreaterThan(min);
      expect(ms).toBeLessThanOrEqual(max);
    });
  }
});

describe('parseSpeed', () => {
  it('valid_Passes', () => {
    expect(parseSpeed('slow')).toBe('slow');
    expect(parseSpeed('fast')).toBe('fast');
  });
  it('invalidOrMissing_Normal', () => {
    expect(parseSpeed('turbo')).toBe('normal');
    expect(parseSpeed(null)).toBe('normal');
    expect(parseSpeed('')).toBe('normal');
  });
});

describe('parseBots', () => {
  it('validRange_Passes', () => {
    expect(parseBots('1')).toBe(1);
    expect(parseBots('5')).toBe(5);
  });
  it('invalid_Null', () => {
    expect(parseBots(null)).toBeNull();
    expect(parseBots('0')).toBeNull();
    expect(parseBots('6')).toBeNull();
    expect(parseBots('2.5')).toBeNull();
    expect(parseBots('x')).toBeNull();
  });
});
