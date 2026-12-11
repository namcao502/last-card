import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readTableTheme, writeTableTheme } from './theme';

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

describe('table theme preference', () => {
  beforeEach(() => { vi.stubGlobal('localStorage', memoryStorage()); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('readTableTheme_Empty_Sunset', () => {
    expect(readTableTheme()).toBe('sunset');
  });

  it('writeTableTheme_Neon_ReadBack', () => {
    writeTableTheme('neon');
    expect(localStorage.getItem('lc-theme')).toBe('neon');
    expect(readTableTheme()).toBe('neon');
  });

  it('readTableTheme_InvalidStored_Sunset', () => {
    localStorage.setItem('lc-theme', 'purple');
    expect(readTableTheme()).toBe('sunset');
  });

  it('readTableTheme_StorageThrows_Sunset', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); } });
    expect(readTableTheme()).toBe('sunset');
  });
});
