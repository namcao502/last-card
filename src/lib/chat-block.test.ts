import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addBlocked, isBlocked, readBlocked, removeBlocked, type BlockedUser } from './chat-block';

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

const bob: BlockedUser = { uid: 'bob', name: 'Bob' };
const carol: BlockedUser = { uid: 'carol', name: 'Carol' };

describe('chat block list', () => {
  beforeEach(() => { vi.stubGlobal('localStorage', memoryStorage()); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('addBlocked_New_Appends', () => {
    const list = [bob];
    expect(addBlocked(list, carol)).toEqual([bob, carol]);
    expect(list).toEqual([bob]);
  });

  it('addBlocked_Duplicate_NoChange', () => {
    expect(addBlocked([bob], { uid: 'bob', name: 'Bobby' })).toEqual([bob]);
  });

  it('removeBlocked_RemovesUid', () => {
    expect(removeBlocked([bob, carol], 'bob')).toEqual([carol]);
  });

  it('isBlocked_Listed_True', () => {
    expect(isBlocked([bob], 'bob')).toBe(true);
    expect(isBlocked([bob], 'carol')).toBe(false);
  });

  it('readBlocked_CorruptJson_ReturnsEmpty', () => {
    localStorage.setItem('lc-blocked', '{not json');
    expect(readBlocked()).toEqual([]);
  });
});
