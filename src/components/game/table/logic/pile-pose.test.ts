import { describe, expect, it } from 'vitest';
import type { Card } from '@last-card/engine';
import type { PileEntry } from '../Tray';
import { pilePose, scatter } from './helpers';

const entry = (id: string, group: string): PileEntry => ({
  card: { id, kind: 'number', color: 'red', value: 1 } as Card,
  fromX: 0, fromY: 0, fromMe: false, group,
});

describe('pilePose', () => {
  it('pilePose_SingleCardGroupUsesScatter', () => {
    const poses = pilePose([entry('a', 'a'), entry('b', 'b')]);
    const s = scatter('b');
    expect(poses[1]).toEqual({ x: s.dx, y: s.dy, rotate: s.rot });
  });

  it('pilePose_FansTheNewestGroup', () => {
    const poses = pilePose([entry('o', 'o'), entry('a', '7'), entry('b', '7'), entry('c', '7')]);
    expect(poses[1].x).toBeLessThan(poses[2].x);
    expect(poses[2].x).toBeLessThan(poses[3].x);
    expect(poses[2].x).toBe(0);
  });

  it('pilePose_OlderGroupsStayScattered', () => {
    const poses = pilePose([entry('a', '5'), entry('b', '5'), entry('c', '7'), entry('d', '7')]);
    const s = scatter('a');
    expect(poses[0]).toEqual({ x: s.dx, y: s.dy, rotate: s.rot });
  });
});
