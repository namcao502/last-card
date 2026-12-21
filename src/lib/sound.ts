export type SoundName = 'play' | 'draw' | 'turn' | 'win' | 'impact1' | 'impact2' | 'impact3' | 'impact4'
  | 'shield' | 'counter' | 'whoosh' | 'x2' | 'halve';

const STORAGE_KEY = 'lc-sound';

export interface Tone { freq: number; start: number; dur: number; type: OscillatorType; gain: number }

// 1-3 short oscillators per sound, all under 450ms in total.
const TONES: Record<SoundName, Tone[]> = {
  play: [
    { freq: 520, start: 0, dur: 0.08, type: 'triangle', gain: 0.07 },
    { freq: 390, start: 0.04, dur: 0.1, type: 'triangle', gain: 0.05 },
  ],
  draw: [
    { freq: 300, start: 0, dur: 0.07, type: 'sine', gain: 0.07 },
    { freq: 220, start: 0.05, dur: 0.09, type: 'sine', gain: 0.06 },
  ],
  turn: [
    { freq: 660, start: 0, dur: 0.1, type: 'sine', gain: 0.07 },
    { freq: 880, start: 0.1, dur: 0.14, type: 'sine', gain: 0.07 },
  ],
  win: [
    { freq: 523, start: 0, dur: 0.09, type: 'triangle', gain: 0.07 },
    { freq: 659, start: 0.09, dur: 0.09, type: 'triangle', gain: 0.07 },
    { freq: 784, start: 0.18, dur: 0.11, type: 'triangle', gain: 0.07 },
  ],
  // Draw-stack landings: the more cards a play adds, the lower and louder the thud.
  impact1: [
    { freq: 240, start: 0, dur: 0.08, type: 'sine', gain: 0.06 },
  ],
  impact2: [
    { freq: 190, start: 0, dur: 0.12, type: 'sine', gain: 0.09 },
    { freq: 130, start: 0.02, dur: 0.12, type: 'triangle', gain: 0.04 },
  ],
  impact3: [
    { freq: 140, start: 0, dur: 0.18, type: 'sine', gain: 0.12 },
    { freq: 90, start: 0.02, dur: 0.22, type: 'triangle', gain: 0.06 },
  ],
  impact4: [
    { freq: 100, start: 0, dur: 0.26, type: 'sine', gain: 0.16 },
    { freq: 62, start: 0.02, dur: 0.34, type: 'triangle', gain: 0.09 },
    { freq: 45, start: 0.05, dur: 0.4, type: 'sawtooth', gain: 0.03 },
  ],
  // Stack cards: a bright shimmer for a shield, a hard bounce for a counter, a sweep for a reverse.
  shield: [
    { freq: 880, start: 0, dur: 0.12, type: 'sine', gain: 0.05 },
    { freq: 1320, start: 0.05, dur: 0.18, type: 'sine', gain: 0.04 },
  ],
  counter: [
    { freq: 420, start: 0, dur: 0.06, type: 'square', gain: 0.03 },
    { freq: 620, start: 0.07, dur: 0.1, type: 'triangle', gain: 0.06 },
  ],
  whoosh: [
    { freq: 300, start: 0, dur: 0.12, type: 'sawtooth', gain: 0.025 },
    { freq: 450, start: 0.08, dur: 0.12, type: 'sawtooth', gain: 0.025 },
    { freq: 650, start: 0.16, dur: 0.14, type: 'sawtooth', gain: 0.02 },
  ],
  x2: [
    { freq: 520, start: 0, dur: 0.08, type: 'square', gain: 0.03 },
    { freq: 1040, start: 0.08, dur: 0.12, type: 'square', gain: 0.03 },
  ],
  halve: [
    { freq: 700, start: 0, dur: 0.08, type: 'triangle', gain: 0.06 },
    { freq: 350, start: 0.08, dur: 0.14, type: 'triangle', gain: 0.06 },
  ],
};

/** The oscillators a sound is made of (read-only; exposed for tests). */
export function soundTones(name: SoundName): readonly Tone[] {
  return TONES[name];
}

let ctx: AudioContext | null = null;

export function isSoundOn(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== '0';
  } catch {
    return true;
  }
}

export function setSoundOn(on: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, on ? '1' : '0');
  } catch {
    // storage unavailable (private mode): the choice just is not persisted
  }
}

/** Short synthesized cue, no asset files. Silent no-op when off or when Web Audio is missing. */
export function playSound(name: SoundName): void {
  if (!isSoundOn()) return;
  try {
    if (!ctx) {
      const Ctor = window.AudioContext
        ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      ctx = new Ctor();
    }
    // Autoplay policy leaves the context suspended until a user gesture has happened.
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime;
    for (const tone of TONES[name]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = t0 + tone.start;
      osc.type = tone.type;
      osc.frequency.value = tone.freq;
      gain.gain.setValueAtTime(tone.gain, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + tone.dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + tone.dur);
    }
  } catch {
    // audio can fail (autoplay policy, no device): never break the game over a sound
  }
}
