import { describe, expect, it } from 'vitest';
import { TABLE_THEMES } from '../theme';
import { BEATS_PER_BAR, SONGS } from './songs';

describe.each(TABLE_THEMES)('%s tune', (theme) => {
  const song = SONGS[theme];
  const bars = Array.from({ length: song.bars }, (_, bar) => song.notes(bar));

  it('EveryNote_IsPlayable_AndStartsInsideItsBar', () => {
    for (const n of bars.flat()) {
      expect(n.at).toBeGreaterThanOrEqual(0);
      expect(n.at).toBeLessThan(BEATS_PER_BAR);
      expect(n.dur).toBeGreaterThan(0);
      expect(n.midi).toBeGreaterThanOrEqual(36);
      expect(n.midi).toBeLessThanOrEqual(84);
      expect(n.vel).toBeGreaterThan(0);
      expect(n.vel).toBeLessThanOrEqual(1);
    }
  });

  it('NoBarIsEmpty_AndTheTuneIsTheSameEveryTime', () => {
    expect(bars.every((b) => b.length > 0)).toBe(true);
    expect(song.notes(5)).toEqual(song.notes(5));
  });

  it('ComesAroundAgain_OnTheSameHarmony', () => {
    const bass = (bar: number): number[] => song.notes(bar).filter((n) => n.voice === 'bass').map((n) => n.midi);
    for (let bar = 0; bar < song.bars; bar++) expect(bass(bar + song.bars)).toEqual(bass(bar));
  });
});

it('TeaTune_StaysInDPentatonic', () => {
  const pentatonic = new Set([2, 4, 6, 9, 11]); // D E F# A B
  const notes = Array.from({ length: SONGS.tea.bars }, (_, bar) => SONGS.tea.notes(bar)).flat();
  expect(notes.filter((n) => !pentatonic.has(n.midi % 12))).toEqual([]);
});
