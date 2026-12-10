export type SoundName = 'play' | 'draw' | 'turn' | 'win';

const STORAGE_KEY = 'lc-sound';

interface Tone { freq: number; start: number; dur: number; type: OscillatorType; gain: number }

// 1-3 short oscillators per sound, all under 300ms in total.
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
};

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
