import { describe, it, expect } from 'vitest';
import { nextWindow } from '../src/ratelimit.js';

describe('nextWindow (fixed-window counter)', () => {
  const limit = { max: 3, windowMs: 60_000 };
  const now = 1_000_000;

  it('opens a window on the first call', () => {
    expect(nextWindow(null, now, limit)).toEqual({ start: now, count: 1 });
  });
  it('counts calls inside the window', () => {
    expect(nextWindow({ start: now, count: 2 }, now + 10, limit)).toEqual({ start: now, count: 3 });
  });
  it('rejects the call past the limit (null = abort)', () => {
    expect(nextWindow({ start: now, count: 3 }, now + 10, limit)).toBeNull();
  });
  it('starts a fresh window once the old one expired', () => {
    expect(nextWindow({ start: now, count: 3 }, now + 60_000, limit)).toEqual({ start: now + 60_000, count: 1 });
  });
  it('treats a malformed stored value as no window', () => {
    expect(nextWindow({ start: 'x', count: 9 } as never, now, limit)).toEqual({ start: now, count: 1 });
  });
});
