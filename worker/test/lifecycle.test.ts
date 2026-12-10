// Room lifecycle: host handover and idle reaping.
import { describe, it, expect } from 'vitest';
import { pickNextHost, isAbandoned, nextIdleCheck, ROOM_IDLE_MS } from '../src/lifecycle';

describe('pickNextHost', () => {
  const seats = {
    host: { isBot: false, seatIndex: 0 },
    bot_1: { isBot: true, seatIndex: 1 },
    late: { isBot: false, seatIndex: 3 },
    early: { isBot: false, seatIndex: 2 },
  };
  it('promotes the remaining human with the lowest seat index', () => {
    expect(pickNextHost(seats, { host: true, late: true, early: true }, 'host')).toBe('early');
  });
  it('never promotes a bot or a non-member', () => {
    expect(pickNextHost(seats, { host: true, late: true }, 'host')).toBe('late');
  });
  it('returns null when no other human remains', () => {
    expect(pickNextHost(seats, { host: true }, 'host')).toBeNull();
  });
});

describe('isAbandoned', () => {
  const now = 1_000_000_000_000;
  const old = now - ROOM_IDLE_MS - 1;
  it('keeps a room with anyone online', () => {
    expect(isAbandoned({ createdAt: old, presence: { a: { online: true, lastSeen: old } } }, now)).toBe(false);
  });
  it('keeps a room someone left only recently', () => {
    expect(isAbandoned({ createdAt: old, presence: { a: { online: false, lastSeen: now - 1000 } } }, now)).toBe(false);
  });
  it('keeps a brand-new room with no presence yet', () => {
    expect(isAbandoned({ createdAt: now - 1000, presence: {} }, now)).toBe(false);
  });
  it('reaps an old room whose humans all went offline long ago', () => {
    expect(isAbandoned({ createdAt: old, presence: { a: { online: false, lastSeen: old } } }, now)).toBe(true);
  });
  it('reaps an old room that never had presence', () => {
    expect(isAbandoned({ createdAt: old, presence: null }, now)).toBe(true);
  });
  it('reaps a room with a missing createdAt and no presence', () => {
    expect(isAbandoned({ createdAt: undefined, presence: undefined }, now)).toBe(true);
  });
});

describe('nextIdleCheck', () => {
  it('is the idle window after the latest of creation and last presence', () => {
    expect(nextIdleCheck({ createdAt: 100, presence: { a: { online: false, lastSeen: 500 } } })).toBe(500 + ROOM_IDLE_MS + 1);
    expect(nextIdleCheck({ createdAt: 900, presence: {} })).toBe(900 + ROOM_IDLE_MS + 1);
  });
});
