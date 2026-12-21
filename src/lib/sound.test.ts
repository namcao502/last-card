import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isSoundOn, setSoundOn, soundTones } from './sound';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => { data.delete(k); },
    setItem: (k, v) => { data.set(k, String(v)); },
  };
}

describe('sound preference', () => {
  beforeEach(() => { vi.stubGlobal('localStorage', memoryStorage()); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('isSoundOn_Default_True', () => {
    expect(isSoundOn()).toBe(true);
  });

  it('setSoundOn_False_Persists', () => {
    setSoundOn(false);
    expect(localStorage.getItem('lc-sound')).toBe('0');
    expect(isSoundOn()).toBe(false);
    setSoundOn(true);
    expect(isSoundOn()).toBe(true);
  });
});

describe('impact sounds', () => {
  const names = ['impact1', 'impact2', 'impact3', 'impact4'] as const;
  const lowest = (n: (typeof names)[number]) => Math.min(...soundTones(n).map((t) => t.freq));
  const loudest = (n: (typeof names)[number]) => Math.max(...soundTones(n).map((t) => t.gain));

  it('impactSounds_HeavierTiers_AreLowerAndLouder', () => {
    for (let i = 1; i < names.length; i++) {
      expect(lowest(names[i])).toBeLessThan(lowest(names[i - 1]));
      expect(loudest(names[i])).toBeGreaterThan(loudest(names[i - 1]));
    }
  });
});

describe('stack card sounds', () => {
  it('stackSounds_EachIsShortAndAudible', () => {
    for (const name of ['shield', 'counter', 'whoosh', 'x2', 'halve', 'skip', 'again', 'bomb', 'duel', 'flick', 'eye', 'wave'] as const) {
      const tones = soundTones(name);
      expect(tones.length).toBeGreaterThan(0);
      expect(Math.max(...tones.map((t) => t.start + t.dur))).toBeLessThanOrEqual(0.45);
    }
  });
});
