import { describe, expect, it } from 'vitest';
import type { Card } from '@last-card/engine';
import { hintFor, type HintState } from './hint';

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
    expect(hintFor({ ...base, pending: p })).toEqual({ kind: 'stack', total: 4, blackOnly: false });
    expect(hintFor({ ...base, pending: { ...p, source: 'blackDraw' } })).toEqual({ kind: 'stack', total: 4, blackOnly: true });
  });
  it('duel and bomb by phase', () => {
    expect(hintFor({ ...base, phase: 'duel' })).toEqual({ kind: 'duel' });
    expect(hintFor({ ...base, phase: 'bombResponse' })).toEqual({ kind: 'bomb' });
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
