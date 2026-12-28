import { describe, expect, it } from 'vitest';
import type { Card } from '@last-card/engine';
import { hintFor, hintKey, pillHintFor, type HintState, type PillContext } from './hint';

const top: Card = { id: 't', color: 'blue', kind: 'number', value: 4 };
const base = {
  phase: 'playing', discardTop: top, currentColor: 'blue', colorLocked: false,
  pending: null, pendingUntil: null,
} as HintState;

describe('hintFor', () => {
  it('defaults to match', () => {
    expect(hintFor(base)).toEqual({ kind: 'match', top, color: 'blue' });
  });
  it('locked', () => {
    expect(hintFor({ ...base, colorLocked: true })).toEqual({ kind: 'locked', color: 'blue' });
  });
  it('until', () => {
    expect(hintFor({ ...base, pendingUntil: { color: 'red' } })).toEqual({ kind: 'until', color: 'red' });
  });
  it('stack with blackOnly flag', () => {
    const p = { total: 4, topValue: 2, source: 'colorDraw' as const };
    expect(hintFor({ ...base, pending: p })).toEqual({ kind: 'stack', total: 4, blackOnly: false, minValue: 2 });
    expect(hintFor({ ...base, pending: { ...p, source: 'blackDraw' } })).toEqual({ kind: 'stack', total: 4, blackOnly: true, minValue: 2 });
  });
  it('duel and bomb by phase', () => {
    expect(hintFor({ ...base, phase: 'duel' })).toEqual({ kind: 'duel' });
    expect(hintFor({ ...base, phase: 'bombResponse' })).toEqual({ kind: 'bomb' });
    expect(hintFor({ ...base, phase: 'targetResponse' })).toEqual({ kind: 'swap' });
  });
  it('priority bomb > duel > stack > until > locked > match', () => {
    const all = {
      ...base, colorLocked: true, pendingUntil: { color: 'red' as const },
      pending: { total: 2, topValue: 2, source: 'colorDraw' as const },
    };
    expect(hintFor(all).kind).toBe('stack');
    expect(hintFor({ ...all, pending: null }).kind).toBe('until');
    expect(hintFor({ ...all, pending: null, pendingUntil: null }).kind).toBe('locked');
    expect(hintFor({ ...all, phase: 'duel' }).kind).toBe('duel');
    expect(hintFor({ ...all, phase: 'bombResponse' }).kind).toBe('bomb');
  });
});

describe('pillHintFor', () => {
  const who = { id: 'bob', name: 'Bob' };
  const ctx = (over: Partial<PillContext> = {}): PillContext => (
    { myTurn: true, active: who, info: null, pickColorTop: null, ...over }
  );
  it('my turn follows the state hint', () => {
    expect(pillHintFor(base, ctx())).toEqual({ kind: 'match', top, color: 'blue' });
    expect(pillHintFor({ ...base, phase: 'bombResponse' }, ctx()).kind).toBe('bomb');
    expect(pillHintFor({ ...base, pendingUntil: { color: 'red' } }, ctx()))
      .toEqual({ kind: 'until', color: 'red' });
    const pending = { total: 8, topValue: 4, source: 'colorDraw' as const };
    expect(pillHintFor({ ...base, pending }, ctx()))
      .toEqual({ kind: 'stack', total: 8, blackOnly: false, minValue: 4 });
  });
  it('not my turn waits on the active player, whatever the phase', () => {
    expect(pillHintFor(base, ctx({ myTurn: false }))).toEqual({ kind: 'waiting', who });
    expect(pillHintFor({ ...base, phase: 'duel' }, ctx({ myTurn: false })).kind).toBe('waiting');
  });
  it('transient info beats the state, and the colour picker beats info', () => {
    expect(pillHintFor(base, ctx({ info: 'Bob skipped you.' }))).toEqual({ kind: 'info', text: 'Bob skipped you.' });
    expect(pillHintFor(base, ctx({ myTurn: false, info: 'x' })).kind).toBe('info');
    expect(pillHintFor(base, ctx({ info: 'x', pickColorTop: top })).kind).toBe('pickColor');
  });
});

describe('hintKey', () => {
  it('changes with the state and not with unrelated renders', () => {
    const a = hintFor(base);
    expect(hintKey(a)).toBe(hintKey(hintFor({ ...base })));
    expect(hintKey(a)).not.toBe(hintKey(hintFor({ ...base, colorLocked: true })));
    const s = { total: 4, topValue: 2, source: 'colorDraw' as const };
    expect(hintKey(hintFor({ ...base, pending: s }))).not.toBe(hintKey(hintFor({ ...base, pending: { ...s, total: 6 } })));
    expect(hintKey({ kind: 'waiting', who: { id: 'a', name: 'A' } })).not.toBe(hintKey({ kind: 'waiting', who: { id: 'b', name: 'B' } }));
  });
});
