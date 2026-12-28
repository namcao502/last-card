import type { TableTheme } from '../theme';

/** How a note is played (synth.ts). */
export type Voice = 'mallet' | 'zither' | 'bass' | 'pad' | 'arp' | 'lead' | 'kick';
/** One note of a bar: start and length in beats, MIDI pitch, loudness 0-1. */
export interface Note { at: number; dur: number; midi: number; voice: Voice; vel: number }
export interface Song {
  bpm: number;
  /** Bars before the tune repeats. */
  bars: number;
  /** Everything that starts in bar `bar`, counted from the start of the music and never reset. */
  notes: (bar: number) => Note[];
}

export const BEATS_PER_BAR = 4;
const BARS = 16;

/** Start beat, MIDI pitch, length in beats. */
type Tune = readonly (readonly [number, number, number])[];
interface Chord { bass: number; tones: readonly number[] }

/** Steady "random" 0-1 per place in the song, so every pass breathes a little but replays the same. */
function wobble(bar: number, i: number): number {
  const x = Math.sin(bar * 127.1 + i * 311.7) * 43758.5453;
  return x - Math.floor(x);
}
const tune = (line: Tune | undefined, voice: Voice, vel: number): Note[] =>
  (line ?? []).map(([at, midi, dur]) => ({ at, midi, dur, voice, vel }));

// ---- Sunset: warm and slow, a marimba rocking over F major sevenths --------------------------------

const SUNSET_CHORDS: readonly Chord[] = [
  { bass: 41, tones: [53, 60, 64, 69, 72] }, // Fmaj7
  { bass: 38, tones: [50, 57, 60, 65, 69] }, // Dm7
  { bass: 46, tones: [58, 62, 65, 69, 74] }, // Bbmaj7
  { bass: 48, tones: [55, 58, 62, 64, 70] }, // C9
  { bass: 45, tones: [52, 57, 60, 64, 67] }, // Am7
  { bass: 38, tones: [50, 57, 60, 65, 69] }, // Dm7
  { bass: 43, tones: [55, 58, 62, 65, 70] }, // Gm7
  { bass: 48, tones: [55, 58, 62, 64, 70] }, // C9
];
const SUNSET_ROCK = [[0, 2, 3, 4, 3, 2, 4, 3], [0, 3, 2, 4, 1, 3, 2, 4]];
const SUNSET_TUNE: readonly Tune[] = [
  [[0, 72, 1.5], [1.5, 69, 0.5], [2, 67, 2]], [[1, 65, 1], [2, 69, 2]],
  [[0, 74, 1.5], [1.5, 72, 0.5], [2, 69, 2]], [[1, 67, 1], [2, 64, 1], [3, 67, 1]],
  [[0, 72, 1.5], [1.5, 76, 0.5], [2, 74, 2]], [[1, 72, 1], [2, 69, 2]],
  [[0, 70, 1], [1, 69, 1], [2, 67, 2]], [[1, 64, 1], [2, 65, 0.5], [2.5, 67, 1.5]],
];

function sunset(bar: number): Note[] {
  const pos = bar % BARS;
  const chord = SUNSET_CHORDS[pos % 8];
  const rock = SUNSET_ROCK[Math.floor(bar / 4) % 2]
    // The odd offbeat rests, so the pattern does not tick like a clock.
    .flatMap((tone, i): Note[] => (i % 2 === 1 && wobble(bar, i) < 0.22 ? []
      : [{ at: i / 2, dur: 1, midi: chord.tones[tone], voice: 'mallet', vel: (i % 4 === 0 ? 0.5 : 0.34) + wobble(bar, i + 9) * 0.1 }]));
  return [
    { at: 0, dur: 3.5, midi: chord.bass, voice: 'bass', vel: 0.6 },
    ...chord.tones.slice(1, 4).map((midi): Note => ({ at: 0, dur: BEATS_PER_BAR, midi, voice: 'pad', vel: 0.3 })),
    ...rock,
    ...tune(pos >= 8 ? SUNSET_TUNE[pos - 8] : undefined, 'mallet', 0.8),
  ];
}

// ---- Night (neon): a low pulse and a soft synth arpeggio in A minor --------------------------------

const NEON_CHORDS: readonly Chord[] = [
  { bass: 45, tones: [57, 64, 69, 72] }, // Am
  { bass: 41, tones: [57, 60, 65, 72] }, // F
  { bass: 48, tones: [55, 60, 64, 72] }, // C
  { bass: 43, tones: [55, 59, 62, 71] }, // G
  { bass: 45, tones: [57, 64, 69, 72] }, // Am
  { bass: 41, tones: [57, 60, 65, 72] }, // F
  { bass: 50, tones: [57, 62, 65, 69] }, // Dm
  { bass: 40, tones: [55, 59, 64, 71] }, // Em
];
const NEON_BASS = [0, 0.75, 1.5, 2, 2.75, 3.5];
const NEON_ARP = [0, 1, 2, 3, 2, 1, 2, 3];
const NEON_TUNE: readonly Tune[] = [
  [[0, 76, 3], [3, 74, 1]], [[0, 72, 4]], [[0, 67, 2], [2, 72, 2]], [[0, 71, 3], [3, 69, 1]],
  [[0, 76, 3], [3, 79, 1]], [[0, 77, 2], [2, 76, 2]], [[0, 74, 3], [3, 72, 1]], [[0, 71, 4]],
];

function neon(bar: number): Note[] {
  const pos = bar % BARS;
  const chord = NEON_CHORDS[pos % 8];
  return [
    ...[0, 2].map((at): Note => ({ at, dur: 0.5, midi: 36, voice: 'kick', vel: 0.55 })),
    ...NEON_BASS.map((at, i): Note => ({ at, dur: 0.6, midi: chord.bass, voice: 'bass', vel: i === 0 ? 0.6 : 0.42 })),
    ...chord.tones.slice(0, 3).map((midi): Note => ({ at: 0, dur: BEATS_PER_BAR, midi, voice: 'pad', vel: 0.34 })),
    ...Array.from({ length: 16 }, (_, i): Note => (
      { at: i / 4, dur: 0.25, midi: chord.tones[NEON_ARP[i % 8]], voice: 'arp', vel: (i % 4 === 0 ? 0.4 : 0.24) + wobble(bar, i) * 0.08 })),
    ...tune(pos >= 8 ? NEON_TUNE[pos - 8] : undefined, 'lead', 0.5),
  ];
}

// ---- Tea house: a zither thinking out loud in D pentatonic, with room to breathe ----------------------

const TEA_BASS = [50, 50, 47, 45, 50, 47, 45, 50];
const TEA_TUNE: readonly Tune[] = [
  [[0, 69, 1], [1, 74, 1], [2, 71, 2]], [[1, 69, 1], [2, 66, 2]],
  [[0, 64, 1], [1, 66, 0.5], [1.5, 69, 0.5], [2, 64, 2]], [[2, 62, 2]],
  [[0, 74, 1], [1, 76, 0.5], [1.5, 78, 0.5], [2, 76, 2]], [[1, 74, 1], [2, 71, 2]],
  [[0, 69, 1.5], [1.5, 71, 0.5], [2, 66, 2]], [[1, 64, 1], [2, 62, 2]],
  [[0, 81, 1.5], [1.5, 78, 0.5], [2, 76, 2]], [[1, 78, 0.5], [1.5, 76, 0.5], [2, 74, 2]],
  [[0, 71, 1], [1, 74, 1], [2, 69, 2]], [],
  [[0, 66, 1], [1, 69, 0.5], [1.5, 71, 0.5], [2, 74, 2]], [[1, 71, 1], [2, 69, 2]],
  [[0, 66, 1], [1, 64, 1], [2, 62, 2]], [[2, 57, 2]],
];

function tea(bar: number): Note[] {
  const pos = bar % BARS;
  const root = TEA_BASS[Math.floor(pos / 2)];
  const low: Note[] = pos % 2 === 0
    ? [{ at: 0, dur: 7, midi: root, voice: 'bass', vel: 0.5 }, { at: 0, dur: 7.5, midi: 62, voice: 'pad', vel: 0.2 }, { at: 0, dur: 7.5, midi: 57, voice: 'pad', vel: 0.22 }]
    : [{ at: 0.5, dur: 2, midi: root + 12, voice: 'zither', vel: 0.28 }];
  return [...low, ...tune(TEA_TUNE[pos], 'zither', 0.7 + wobble(bar, 1) * 0.12)];
}

export const SONGS: Record<TableTheme, Song> = {
  sunset: { bpm: 76, bars: BARS, notes: sunset },
  neon: { bpm: 92, bars: BARS, notes: neon },
  tea: { bpm: 60, bars: BARS, notes: tea },
};

/** Length of one bar in seconds. */
export const barSeconds = (song: Song): number => (BEATS_PER_BAR * 60) / song.bpm;
