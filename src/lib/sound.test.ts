import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isSoundOn, setSoundOn } from './sound';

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
