import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readSeasonSetting, writeSeasonSetting } from './setting';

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

describe('season setting', () => {
  beforeEach(() => { vi.stubGlobal('localStorage', memoryStorage()); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('readSeasonSetting_DefaultsToAuto', () => { expect(readSeasonSetting()).toBe('auto'); });
  it('readSeasonSetting_RejectsJunk', () => {
    localStorage.setItem('lc-season', 'monsoon');
    expect(readSeasonSetting()).toBe('auto');
  });
  it('readSeasonSetting_ReadsSavedSeason', () => {
    writeSeasonSetting('tet');
    expect(localStorage.getItem('lc-season')).toBe('tet');
    expect(readSeasonSetting()).toBe('tet');
  });
});
