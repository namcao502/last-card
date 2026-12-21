import { describe, expect, it } from 'vitest';
import type { Card, LogEntry } from '@last-card/engine';
import { stackFxFrom } from './stack-fx';

const card = (id: string, kind: Card['kind'], value: number | null = null, color: Card['color'] = 'black'): Card => ({ id, color, kind, value });
let seq = 0;
const entry = (over: Partial<LogEntry>): LogEntry =>
  ({ seq: ++seq, actorId: 'p1', actorName: 'P1', kind: 'play', text: 'played', ...over }) as LogEntry;
const detail = (cards: Card[], text = 'copied'): LogEntry => entry({ kind: 'system', detail: true, text, cards });

describe('stackFxFrom', () => {
  it('stackFxFrom_ShieldAndCounterOnAStack', () => {
    const log = [entry({ kind: 'shield', stackId: 1 }), entry({ kind: 'counter', actorId: 'p2', stackId: 1 })];
    expect(stackFxFrom(log, 0)).toEqual([
      { kind: 'shield', actorId: 'p1', seq: log[0].seq, onStack: true },
      { kind: 'counter', actorId: 'p2', seq: log[1].seq, onStack: true },
    ]);
  });

  it('stackFxFrom_BombShieldIsNotOnAStack', () => {
    const log = [entry({ kind: 'shield', text: 'shielded the bomb' })];
    expect(stackFxFrom(log, 0)[0]).toMatchObject({ kind: 'shield', onStack: false });
  });

  it('stackFxFrom_PlaysOfReverseX2AndHalve', () => {
    const log = [
      entry({ cards: [card('rv', 'reverseDraw', 4)], stackId: 2 }),
      entry({ cards: [card('d', 'draw', 4, 'red'), card('m', 'mult', 2)], stackId: 2 }),
      entry({ cards: [card('m2', 'mult', 2)], stackId: 2 }),
      entry({ cards: [card('dv', 'div', 2)], stackId: 2 }),
      detail([card('a', 'number', 1, 'red'), card('b', 'number', 2, 'red'), card('c', 'number', 3, 'red')], '/2 - drew 3'),
    ];
    expect(stackFxFrom(log, 0).map((f) => [f.kind, f.drew])).toEqual([
      ['reverse', undefined], ['x2', undefined], ['x2', undefined], ['halve', 3],
    ]);
  });

  it('stackFxFrom_RecycleTakesTheCopiedKind', () => {
    const log = [
      entry({ cards: [card('r1', 'recycle')], stackId: 3 }), detail([card('sh', 'shield')]),
      entry({ cards: [card('r2', 'recycle')], stackId: 3 }), detail([card('co', 'counter')]),
      entry({ cards: [card('r3', 'recycle')] }), detail([card('sk', 'skip', null, 'red')]),
    ];
    expect(stackFxFrom(log, 0).map((f) => [f.kind, f.onStack])).toEqual([['shield', true], ['counter', true]]);
  });

  it('stackFxFrom_SkipsEntriesAlreadySeenAndOrdinaryPlays', () => {
    const log = [entry({ kind: 'shield', stackId: 1 }), entry({ cards: [card('n', 'number', 5, 'red')] }), entry({ kind: 'draw' })];
    expect(stackFxFrom(log, log[0].seq)).toEqual([]);
  });
});
