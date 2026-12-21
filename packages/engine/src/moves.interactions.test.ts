import { describe, it, expect } from 'vitest';
import { applyMove } from './moves';
import { isMoveLegal, getPlayableCards } from './rules';
import { DEFAULT_CONFIG } from './config';
import type { GameState, PlayerState, PendingDraw } from './state';
import type { Card } from './cards';

const C = (over: Partial<Card>): Card => ({ id: 'x', color: 'red', kind: 'number', value: 1, ...over });
const B = (kind: Card['kind'], id: string, value: number | null = null): Card => C({ id, kind, value, color: 'black' });
const SPARE = (id: string): Card => C({ id, color: 'blue', value: 3 });
function mk(over: Partial<GameState>, hands: Card[][]): GameState {
  const players: PlayerState[] = ['p1', 'p2', 'p3'].map((id, i) => ({
    id, name: id, isBot: false, connected: true, status: 'active',
    hand: hands[i]?.length ? hands[i] : [C({ id: `pad${i}`, color: 'blue', value: 1 }), C({ id: `pq${i}`, color: 'blue', value: 2 })],
  }));
  return {
    phase: 'playing', config: DEFAULT_CONFIG, players,
    drawPile: Array.from({ length: 40 }, (_, i) => C({ id: `d${i}`, color: 'green', value: (i % 9) + 1 })),
    discardPile: [C({ id: 'top', color: 'red', value: 5 })],
    currentColor: 'red', colorLocked: false, turnIndex: 0, direction: 1,
    pending: null, pendingUntil: null, duel: null, bombResponse: null, goAgain: false, drawnPlayable: null, winnerId: null, seed: 's', log: [], chainId: 0, eventSeq: 0, ...over,
  };
}
const stack = (total: number, topValue: number, source: PendingDraw['source'] = 'colorDraw'): PendingDraw => ({ total, topValue, source });
const recyclePlay = (extra: object = {}) => ({ type: 'play' as const, playerId: 'p1', cardIds: ['r'], ...extra });

describe('steal cannot take a last card', () => {
  const s = mk({}, [[B('steal', 's'), SPARE('k'), B('recycle', 'r')], [C({ id: 'only', color: 'blue', value: 9 })], []]);
  it('rejects stealing from a one-card hand', () => {
    const res = isMoveLegal(s, { type: 'play', playerId: 'p1', cardIds: ['s'], targetId: 'p2' });
    expect(res).toMatchObject({ ok: false, code: 'stealLastCard' });
  });
  it('rejects a recycled steal on a one-card hand', () => {
    const r = mk({ discardPile: [SPARE('n'), B('steal', 'st')] }, [[B('recycle', 'r'), SPARE('k')], [C({ id: 'only', color: 'blue', value: 9 })], []]);
    expect(isMoveLegal(r, recyclePlay({ targetId: 'p2', chosenColor: 'red' }))).toMatchObject({ ok: false, code: 'stealLastCard' });
  });
  it('still allows stealing from a two-card hand', () => {
    expect(isMoveLegal(s, { type: 'play', playerId: 'p1', cardIds: ['s'], targetId: 'p3' }).ok).toBe(true);
  });
});

describe('the opening card cannot be recycled, whatever it is', () => {
  it('rejects recycling a lone colored +4 opener', () => {
    const s = mk({ discardPile: [C({ id: 'op', kind: 'draw', value: 4 })] }, [[B('recycle', 'r'), SPARE('k')], [], []]);
    expect(isMoveLegal(s, recyclePlay({ chosenColor: 'blue' }))).toMatchObject({ ok: false, code: 'nothingToRecycleOpening' });
    expect(getPlayableCards(s, 'p1').map(c => c.id)).not.toContain('r');
  });
});

describe('a reverse inside a duel does not flip the table', () => {
  it('keeps the main direction and resumes after the challenger', () => {
    const s = mk({ phase: 'duel', pending: stack(4, 4, 'blackDraw'), duel: { challengerId: 'p1', opponentId: 'p2', activeId: 'p2' } },
      [[], [B('reverseDraw', 'rv', 4), SPARE('k')], []]);
    const r1 = applyMove(s, { type: 'play', playerId: 'p2', cardIds: ['rv'] });
    expect(r1.pending).toMatchObject({ total: 8, topValue: 4 });
    expect(r1.direction).toBe(1);
    const r2 = applyMove(r1, { type: 'draw', playerId: 'p1' });
    expect(r2.direction).toBe(1);
    expect(r2.players[r2.turnIndex].id).toBe('p2');
  });
});

describe('recycle copying a +draw opens a black-only stack', () => {
  it('locks the fresh stack to black', () => {
    const s = mk({ discardPile: [SPARE('n'), C({ id: 'd', color: 'green', kind: 'draw', value: 2 })] }, [[B('recycle', 'r'), SPARE('k')], [], []]);
    expect(applyMove(s, recyclePlay({ chosenColor: 'blue' })).pending).toEqual(stack(2, 2, 'blackDraw'));
  });
});

describe('recycle as a stack response copies the stack card on top', () => {
  const onStack = (top: Card, pending: PendingDraw, over: Partial<GameState> = {}) =>
    mk({ pending, discardPile: [SPARE('n'), top], ...over }, [[B('recycle', 'r'), SPARE('k')], [], []]);

  it('copies a +draw: adds its value, stack becomes black, sets the chosen color', () => {
    const s = onStack(C({ id: 'd', color: 'green', kind: 'draw', value: 4 }), stack(6, 4));
    expect(isMoveLegal(s, recyclePlay({ chosenColor: 'yellow' })).ok).toBe(true);
    expect(getPlayableCards(s, 'p1').map(c => c.id)).toContain('r');
    const r = applyMove(s, recyclePlay({ chosenColor: 'yellow' }));
    expect(r.pending).toEqual(stack(10, 4, 'blackDraw'));
    expect(r.currentColor).toBe('yellow');
    expect(r.players[r.turnIndex].id).toBe('p2');
  });
  it('copies a reverse: adds its value and flips direction', () => {
    const r = applyMove(onStack(B('reverseDraw', 'rv', 4), stack(4, 4, 'blackDraw')), recyclePlay({ chosenColor: 'red' }));
    expect(r.pending).toEqual(stack(8, 4, 'blackDraw'));
    expect(r.direction).toBe(-1);
    expect(r.players[r.turnIndex].id).toBe('p3');
  });
  it('copies x2: adds the top value again', () => {
    const r = applyMove(onStack(B('mult', 'x', 2), stack(10, 4)), recyclePlay({ chosenColor: 'red' }));
    expect(r.pending).toEqual(stack(14, 4, 'blackDraw'));
    expect(r.players[r.turnIndex].id).toBe('p2');
  });
  it('copies shield: passes the same stack to the next player', () => {
    const r = applyMove(onStack(B('shield', 'sh'), stack(6, 4)), recyclePlay({ chosenColor: 'red' }));
    expect(r.pending).toEqual(stack(6, 4, 'blackDraw'));
    expect(r.players[r.turnIndex].id).toBe('p2');
  });
  it('copies counter: bounces the stack to the previous player', () => {
    const r = applyMove(onStack(B('counter', 'co'), stack(6, 4)), recyclePlay({ chosenColor: 'red' }));
    expect(r.pending).toEqual(stack(6, 4, 'blackDraw'));
    expect(r.players[r.turnIndex].id).toBe('p3');
    expect(r.direction).toBe(1);
  });
  it('in a duel, a copied counter hands the stack to the other duelist', () => {
    const s = onStack(B('counter', 'co'), stack(4, 4, 'blackDraw'),
      { phase: 'duel', duel: { challengerId: 'p3', opponentId: 'p1', activeId: 'p1' } });
    const r = applyMove(s, recyclePlay({ chosenColor: 'red' }));
    expect(r.duel?.activeId).toBe('p3');
  });
  it('rejects copying a card that is not a stack card (the duel card itself)', () => {
    const s = onStack(B('duel', 'du'), stack(4, 4, 'blackDraw'), { phase: 'duel', duel: { challengerId: 'p3', opponentId: 'p1', activeId: 'p1' } });
    expect(isMoveLegal(s, recyclePlay({ chosenColor: 'red' }))).toMatchObject({ ok: false, code: 'recycleStackCopy' });
    expect(getPlayableCards(s, 'p1').map(c => c.id)).not.toContain('r');
  });
  it('cannot be the last card', () => {
    const s = mk({ pending: stack(6, 4), discardPile: [SPARE('n'), B('shield', 'sh')] }, [[B('recycle', 'r')], [], []]);
    expect(isMoveLegal(s, recyclePlay({ chosenColor: 'red' }))).toMatchObject({ ok: false, code: 'cannotFinishBlack' });
  });
  it('is not a bomb response', () => {
    const s = mk({ phase: 'bombResponse', discardPile: [SPARE('n'), B('shield', 'sh')],
      bombResponse: { bomberId: 'p3', pending: ['p1', 'p2'], bomberDraw: 4, endColor: 'red' } }, [[B('recycle', 'r'), SPARE('k')], [], []]);
    expect(isMoveLegal(s, recyclePlay({ chosenColor: 'red' }))).toMatchObject({ ok: false, code: 'bombResponseOnly' });
  });
});

describe('with no stack, a stack-only card on top leaves nothing to recycle', () => {
  for (const top of [B('mult', 'x', 2), B('div', 'v', 2), B('shield', 'sh'), B('counter', 'co')]) {
    it(`rejects recycling ${top.kind}`, () => {
      const s = mk({ discardPile: [SPARE('n'), top] }, [[B('recycle', 'r'), SPARE('k')], [], []]);
      expect(isMoveLegal(s, recyclePlay({ chosenColor: 'red' }))).toMatchObject({ ok: false, code: 'nothingToRecycleStackCard' });
      expect(getPlayableCards(s, 'p1').map(c => c.id)).not.toContain('r');
    });
  }
});

describe('recycle logs the card it copied', () => {
  it('attaches the copied card to the "copied" detail line, on and off a stack', () => {
    const onStack = mk({ pending: stack(6, 4), discardPile: [SPARE('n'), B('shield', 'sh')] }, [[B('recycle', 'r'), SPARE('k')], [], []]);
    const a = applyMove(onStack, recyclePlay({ chosenColor: 'red' }));
    expect(a.log.find(e => e.detail && e.text.startsWith('copied'))?.cards?.map(c => c.id)).toEqual(['sh']);
    const offStack = mk({ discardPile: [SPARE('n'), C({ id: 'sk', color: 'green', kind: 'skip', value: null })] }, [[B('recycle', 'r'), SPARE('k')], [], []]);
    const b = applyMove(offStack, recyclePlay({ chosenColor: 'red' }));
    expect(b.log.find(e => e.detail && e.text.startsWith('copied'))?.cards?.map(c => c.id)).toEqual(['sk']);
  });
});

describe('targeted log lines name their target', () => {
  it('duel and draw-until-color carry targetId on their detail line', () => {
    const duel = applyMove(mk({}, [[B('duel', 'du'), SPARE('k')], [], []]), { type: 'play', playerId: 'p1', cardIds: ['du'], targetId: 'p3', chosenColor: 'red' });
    expect(duel.log.find(e => e.detail && e.text.startsWith('challenges'))?.targetId).toBe('p3');
    const duc = applyMove(mk({}, [[B('drawUntilColor', 'u'), SPARE('k')], [], []]), { type: 'play', playerId: 'p1', cardIds: ['u'], chosenColor: 'blue' });
    expect(duc.log.find(e => e.detail && e.text.includes('must draw until'))?.targetId).toBe('p2');
  });
});

describe('color lock lasts until someone plays (decided 2026-12-21)', () => {
  it('a draw-pass keeps the lock for the next player; the next play lifts it', () => {
    const s = mk({ colorLocked: true, drawPile: [C({ id: 'g', color: 'green', value: 8 })] }, [[], [C({ id: 'r9', value: 9 }), SPARE('k')], []]);
    const passed = applyMove(s, { type: 'draw', playerId: 'p1' });
    expect(passed.colorLocked).toBe(true);
    expect(isMoveLegal(passed, { type: 'play', playerId: 'p2', cardIds: ['k'] })).toMatchObject({ ok: false, code: 'notPlayable' });
    expect(applyMove(passed, { type: 'play', playerId: 'p2', cardIds: ['r9'] }).colorLocked).toBe(false);
  });
});
