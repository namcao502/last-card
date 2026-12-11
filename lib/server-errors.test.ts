import { describe, expect, it } from 'vitest';
import { REASON_CODES } from '@last-card/engine';
import { WORKER_ERROR_CODES } from '@last-card/protocol';
import { en } from './i18n/en';
import { vi } from './i18n/vi';
import { RealtimeError } from './realtime/client';
import { ServerError, translateServerError } from './server-errors';

describe('translateServerError', () => {
  it('translates a known code on the Vietnamese UI', () => {
    const err = new ServerError('Not your turn', 'notYourTurn');
    expect(translateServerError(err, vi)).toBe(vi.serverErrors.notYourTurn);
    expect(translateServerError(err, vi)).not.toBe('Not your turn');
  });
  it('translates a Realtime error that carries a reason code', () => {
    const err = new RealtimeError('Room is full', 'resource-exhausted', 'roomFull');
    expect(translateServerError(err, vi)).toBe(vi.serverErrors.roomFull);
  });
  it('fills details, using the UI card name for a kind', () => {
    const err = new ServerError('You have no shield card', 'noCardOfKind', { kind: 'shield' });
    expect(translateServerError(err, vi)).toContain(vi.cards.shield.name);
    expect(translateServerError(err, en)).toContain(en.cards.shield.name);
  });
  it('falls back to the English message for an unknown code', () => {
    const err = new ServerError('Something new', 'brandNewCode' as never);
    expect(translateServerError(err, vi)).toBe('Something new');
  });
  it('falls back to the English message when there is no code', () => {
    expect(translateServerError(new Error('Plain failure'), vi)).toBe('Plain failure');
  });
  it('returns the generic message for a non-Error', () => {
    expect(translateServerError('boom', vi)).toBe(vi.errors.generic);
    expect(translateServerError(undefined, vi)).toBe(vi.errors.generic);
  });
});

describe('serverErrors dictionaries', () => {
  const codes = [...REASON_CODES, ...WORKER_ERROR_CODES];
  it.each([['en', en], ['vi', vi]] as const)('%s has a text for every code', (_name, dict) => {
    for (const code of codes) {
      const text = dict.serverErrors[code];
      expect(text, code).toBeTruthy();
    }
  });
  it('has no extra keys and no code is declared twice', () => {
    expect(new Set(codes).size).toBe(codes.length);
    expect(Object.keys(en.serverErrors).sort()).toEqual([...codes].sort());
    expect(Object.keys(vi.serverErrors).sort()).toEqual([...codes].sort());
  });
});
