import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HIDE_PHOTO_KEY, readHidePhoto, writeHidePhoto } from './avatar';
import { notionistsUri } from './avatar-drawing';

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

describe('notionistsUri', () => {
  it('notionistsUri_IsStablePerSeed', () => {
    const a = notionistsUri('alice');
    expect(notionistsUri('alice')).toBe(a);
    expect(notionistsUri('bob')).not.toBe(a);
    expect(a.startsWith('data:image/svg+xml')).toBe(true);
  });
});

describe('hide-photo preference', () => {
  beforeEach(() => { vi.stubGlobal('localStorage', memoryStorage()); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('readHidePhoto_Empty_False', () => {
    expect(readHidePhoto()).toBe(false);
  });
  it('writeHidePhoto_True_ReadBack', () => {
    writeHidePhoto(true);
    expect(localStorage.getItem(HIDE_PHOTO_KEY)).toBe('1');
    expect(readHidePhoto()).toBe(true);
    writeHidePhoto(false);
    expect(readHidePhoto()).toBe(false);
  });
  it('readHidePhoto_StorageThrows_False', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('denied'); } });
    expect(readHidePhoto()).toBe(false);
  });
});
