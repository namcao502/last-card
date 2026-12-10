import { describe, it, expect } from 'vitest';
import { createRng, seedState, shuffle } from './rng';

describe('rng', () => {
  it('is deterministic for the same seed', () => {
    const a = createRng('seed-1'); const b = createRng('seed-1');
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it('hashes the seed into 128 bits, so seeds are not brute-forceable through a 32-bit state', () => {
    // FNV-1a 32-bit collision pair: identical under the old 32-bit seed hash.
    expect(seedState('costarring')).not.toEqual(seedState('liquid'));
    expect(seedState('abc')).toHaveLength(4);
    expect(new Set(seedState('abc')).size).toBe(4);
  });
  it('shuffle is a permutation and deterministic per seed', () => {
    const arr = [1, 2, 3, 4, 5];
    const s1 = shuffle(arr, createRng('x'));
    const s2 = shuffle(arr, createRng('x'));
    expect(s1).toEqual(s2);
    expect([...s1].sort()).toEqual([1, 2, 3, 4, 5]);
    expect(arr).toEqual([1, 2, 3, 4, 5]); // input not mutated
  });
});
