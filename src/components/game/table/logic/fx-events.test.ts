import { describe, expect, it } from 'vitest';
import type { Card, LogEntry } from '@last-card/engine';
import { fxEventsFrom } from './fx-events';

const card = (id: string, kind: Card['kind'], value: number | null = null, color: Card['color'] = 'black'): Card => ({ id, color, kind, value });
let seq = 0;
const entry = (over: Partial<LogEntry>): LogEntry =>
  ({ seq: ++seq, actorId: 'p1', actorName: 'P1', kind: 'play', text: 'played', ...over }) as LogEntry;
const detail = (cards: Card[], text = 'copied'): LogEntry => entry({ kind: 'system', detail: true, text, cards });

describe('fxEventsFrom', () => {
  it('fxEventsFrom_ShieldAndCounterOnAStack', () => {
    const log = [entry({ kind: 'shield', stackId: 1 }), entry({ kind: 'counter', actorId: 'p2', stackId: 1 })];
    expect(fxEventsFrom(log, 0)).toEqual([
      { kind: 'shield', actorId: 'p1', seq: log[0].seq, onStack: true },
      { kind: 'counter', actorId: 'p2', seq: log[1].seq, onStack: true },
    ]);
  });

  it('fxEventsFrom_BombShieldIsNotOnAStack', () => {
    const log = [entry({ kind: 'shield', text: 'shielded the bomb' })];
    expect(fxEventsFrom(log, 0)[0]).toMatchObject({ kind: 'shield', onStack: false });
  });

  it('fxEventsFrom_PlaysOfReverseX2AndHalve', () => {
    const log = [
      entry({ cards: [card('rv', 'reverseDraw', 4)], stackId: 2 }),
      entry({ cards: [card('d', 'draw', 4, 'red'), card('m', 'mult', 2)], stackId: 2 }),
      entry({ cards: [card('m2', 'mult', 2)], stackId: 2 }),
      entry({ cards: [card('dv', 'div', 2)], stackId: 2 }),
      detail([card('a', 'number', 1, 'red'), card('b', 'number', 2, 'red'), card('c', 'number', 3, 'red')], '/2 - drew 3'),
    ];
    expect(fxEventsFrom(log, 0).map((f) => [f.kind, f.drew])).toEqual([
      ['reverse', undefined], ['x2', undefined], ['x2', undefined], ['halve', 3],
    ]);
  });

  it('fxEventsFrom_RecycleTakesTheCopiedKind', () => {
    const log = [
      entry({ cards: [card('r1', 'recycle')], stackId: 3 }), detail([card('sh', 'shield')]),
      entry({ cards: [card('r2', 'recycle')], stackId: 3 }), detail([card('co', 'counter')]),
      entry({ cards: [card('r3', 'recycle')] }), detail([card('sk', 'skip', null, 'red')]),
    ];
    // A recycled skip earns the skip effect too, off the stack.
    expect(fxEventsFrom(log, 0).map((f) => [f.kind, f.onStack])).toEqual([['shield', true], ['counter', true], ['skip', false]]);
  });

  it('fxEventsFrom_SkipsEntriesAlreadySeenAndOrdinaryPlays', () => {
    const log = [entry({ kind: 'shield', stackId: 1 }), entry({ cards: [card('n', 'number', 5, 'red')] }), entry({ kind: 'draw' })];
    expect(fxEventsFrom(log, log[0].seq)).toEqual([]);
  });
});

describe('fxEventsFrom: special cards', () => {
  const target = (id: string, text = 'x'): LogEntry => entry({ kind: 'system', detail: true, text, targetId: id });

  it('fxEventsFrom_TargetedCardsReadTheTargetFromTheirDetail', () => {
    const log = [
      entry({ cards: [card('sk', 'skip', null, 'red')] }), target('p2', 'skips p2'),
      entry({ cards: [card('st', 'steal')] }), target('p3', 'took a random card'),
      entry({ cards: [card('gi', 'gift')] }), target('p2', 'gave a card'),
      entry({ cards: [card('sw', 'swap')] }), target('p3', 'swapped hands'),
      entry({ cards: [card('ey', 'eye')] }), target('p2', 'peeked'),
      entry({ cards: [card('du', 'duel')], chosenColor: 'blue' }), target('p3', 'challenges'),
      entry({ cards: [card('u', 'drawUntilColor')], chosenColor: 'green' }), target('p2', 'must draw until'),
    ];
    expect(fxEventsFrom(log, 0).map((f) => [f.kind, f.targetId])).toEqual([
      ['skip', 'p2'], ['steal', 'p3'], ['gift', 'p2'], ['swap', 'p3'], ['eye', 'p2'], ['duel', 'p3'], ['drawUntil', 'p2'],
    ]);
  });

  it('fxEventsFrom_SwapWaitsForTheTarget_AndABlockedOneNeverFlies', () => {
    const asked = [entry({ cards: [card('sw', 'swap')] }), target('p3', 'wants to swap hands with p3')];
    expect(fxEventsFrom(asked, 0)).toEqual([]);
    const blocked = [...asked, entry({ kind: 'shield', actorId: 'p3', text: 'shielded the swap' })];
    expect(fxEventsFrom(blocked, 0).map((f) => [f.kind, f.onStack])).toEqual([['shield', false]]);
  });

  it('fxEventsFrom_PlayAgainBombAndWild', () => {
    const log = [
      entry({ cards: [card('pa', 'playAgain', null, 'red')] }),
      entry({ cards: [card('bo', 'bomb')], chosenColor: 'red' }),
      entry({ cards: [card('w', 'wild')], chosenColor: 'yellow' }),
    ];
    expect(fxEventsFrom(log, 0).map((f) => [f.kind, f.color])).toEqual([
      ['playAgain', undefined], ['bomb', 'red'], ['wild', 'yellow'],
    ]);
  });

  it('fxEventsFrom_RecycleCarriesTheCopiedCardAndItsEffect', () => {
    const log = [
      entry({ cards: [card('r1', 'recycle')] }), detail([card('st', 'steal')]), target('p3', 'took a random card'),
      entry({ cards: [card('r2', 'recycle')] }), detail([card('n', 'number', 5, 'red')]),
    ];
    const fx = fxEventsFrom(log, 0);
    expect(fx.map((f) => [f.kind, f.targetId, f.recycled?.id])).toEqual([['steal', 'p3', 'st'], ['recycle', undefined, 'n']]);
  });
});
