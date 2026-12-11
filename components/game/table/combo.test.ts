import { describe, expect, it } from 'vitest';
import type { Card, CardColor } from '@last-card/engine';
import { comboMates, comboStarters } from './combo';

let seq = 0;
const num = (color: CardColor, value: number): Card => ({ id: `n${seq++}`, color, kind: 'number', value });
const special = (kind: 'draw' | 'mult' | 'skip'): Card => ({ id: `s${seq++}`, color: 'red', kind, value: null }) as Card;

describe('comboMates', () => {
  it('finds the pair partner', () => {
    const a = num('red', 5), b = num('red', 5), c = num('blue', 5), d = num('red', 8);
    expect(comboMates([a, b, c, d], a)).toEqual([b.id]);
  });

  it('finds a run of 3', () => {
    const a = num('red', 3), b = num('red', 4), c = num('red', 5), d = num('red', 9);
    expect(comboMates([a, b, c, d], b).sort()).toEqual([a.id, c.id].sort());
  });

  it('does not treat a 2-value chain as a run', () => {
    const a = num('red', 3), b = num('red', 4);
    expect(comboMates([a, b], a)).toEqual([]);
  });

  it('includes a duplicate value inside the chain', () => {
    const a = num('red', 3), b = num('red', 4), b2 = num('red', 4), c = num('red', 5);
    expect(comboMates([a, b, b2, c], a).sort()).toEqual([b.id, b2.id, c.id].sort());
  });

  it('gives a black number no mates', () => {
    const a = num('black', 5), b = num('black', 5);
    expect(comboMates([a, b], a)).toEqual([]);
  });

  it('links draw and mult both ways', () => {
    const d = special('draw'), m = special('mult');
    expect(comboMates([d, m], d)).toEqual([m.id]);
    expect(comboMates([d, m], m)).toEqual([d.id]);
  });

  it('gives a lone special none', () => {
    const s = special('skip');
    expect(comboMates([s, special('draw')], s)).toEqual([]);
  });
});

describe('comboStarters', () => {
  it('keeps only playable cards with mates', () => {
    const a = num('red', 5), b = num('red', 5), c = num('green', 2);
    expect(comboStarters([a, b, c], (x) => x.id === a.id)).toEqual([a.id]);
    expect(comboStarters([a, b, c], () => true)).toEqual([a.id, b.id]);
  });
});
