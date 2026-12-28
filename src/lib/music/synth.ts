import type { TableTheme } from '../theme';
import { SONGS, type Note } from './songs';

/** Overall level per theme, measured so each tune averages about 6 dB under the card cues (sound.ts). */
const LEVEL: Record<TableTheme, number> = { sunset: 0.026, neon: 0.024, tea: 0.04 };

/** The two ends of one tune: notes go into `input`, `out` is its volume. */
export interface MusicBus { input: GainNode; out: GainNode; level: number }

/** Wires a tune to the speakers through a volume and a soft echo; starts silent. */
export function createBus(ctx: BaseAudioContext, theme: TableTheme): MusicBus {
  const input = ctx.createGain();
  const out = ctx.createGain();
  out.gain.value = 0;
  input.connect(out);
  // Echo on the dotted eighth, each repeat darker: gives the dry oscillators some room.
  const echo = ctx.createDelay(2);
  echo.delayTime.value = (60 / SONGS[theme].bpm) * 0.75;
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 1400;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.32;
  const wet = ctx.createGain();
  wet.gain.value = 0.28;
  input.connect(echo);
  echo.connect(tone);
  tone.connect(feedback).connect(echo);
  tone.connect(wet).connect(out);
  out.connect(ctx.destination);
  return { input, out, level: LEVEL[theme] };
}

const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

interface Part { type: OscillatorType; ratio: number; gain: number; detune?: number }
interface Envelope { attack: number; /** Seconds the note rings on after its written length. */ release: number; /** Struck or plucked: fades from the start. */ decays: boolean; lowpass?: number }

const VOICES: Record<Exclude<Note['voice'], 'kick'>, { parts: readonly Part[]; env: Envelope }> = {
  mallet: { parts: [{ type: 'sine', ratio: 1, gain: 0.8 }, { type: 'triangle', ratio: 1, gain: 0.2 }, { type: 'sine', ratio: 4, gain: 0.1 }], env: { attack: 0.004, release: 0.5, decays: true } },
  zither: { parts: [{ type: 'triangle', ratio: 1, gain: 0.7 }, { type: 'sine', ratio: 2, gain: 0.22 }, { type: 'sine', ratio: 3, gain: 0.1 }], env: { attack: 0.003, release: 1.4, decays: true, lowpass: 3200 } },
  bass: { parts: [{ type: 'sine', ratio: 1, gain: 0.7 }, { type: 'triangle', ratio: 1, gain: 0.35 }], env: { attack: 0.02, release: 0.25, decays: true, lowpass: 700 } },
  pad: { parts: [{ type: 'triangle', ratio: 1, gain: 0.5, detune: -6 }, { type: 'triangle', ratio: 1, gain: 0.5, detune: 6 }], env: { attack: 0.9, release: 0.9, decays: false, lowpass: 900 } },
  arp: { parts: [{ type: 'sawtooth', ratio: 1, gain: 0.5 }], env: { attack: 0.005, release: 0.12, decays: true, lowpass: 1300 } },
  lead: { parts: [{ type: 'triangle', ratio: 1, gain: 0.6, detune: -4 }, { type: 'sawtooth', ratio: 1, gain: 0.18, detune: 5 }], env: { attack: 0.08, release: 0.35, decays: false, lowpass: 1800 } },
};

const SILENT = 0.0001;

function playKick(ctx: BaseAudioContext, to: AudioNode, at: number, vel: number): void {
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.frequency.setValueAtTime(120, at);
  osc.frequency.exponentialRampToValueAtTime(48, at + 0.12);
  amp.gain.setValueAtTime(vel, at);
  amp.gain.exponentialRampToValueAtTime(SILENT, at + 0.24);
  osc.connect(amp).connect(to);
  osc.start(at);
  osc.stop(at + 0.25);
}

function playNote(ctx: BaseAudioContext, to: AudioNode, note: Note, at: number, seconds: number): void {
  if (note.voice === 'kick') { playKick(ctx, to, at, note.vel); return; }
  const { parts, env } = VOICES[note.voice];
  const end = at + seconds + env.release;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(SILENT, at);
  amp.gain.linearRampToValueAtTime(note.vel, at + env.attack);
  if (!env.decays) amp.gain.setValueAtTime(note.vel, Math.max(at + env.attack, at + seconds));
  amp.gain.exponentialRampToValueAtTime(SILENT, end);
  let head: AudioNode = amp;
  if (env.lowpass !== undefined) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = env.lowpass;
    filter.connect(amp);
    head = filter;
  }
  amp.connect(to);
  for (const part of parts) {
    const osc = ctx.createOscillator();
    const mix = ctx.createGain();
    const freq = hz(note.midi) * part.ratio;
    osc.type = part.type;
    osc.detune.value = part.detune ?? 0;
    osc.frequency.setValueAtTime(freq, at);
    if (note.voice === 'zither') {   // the finger presses the string up to pitch
      osc.frequency.setValueAtTime(freq * 0.975, at);
      osc.frequency.exponentialRampToValueAtTime(freq, at + 0.07);
    }
    mix.gain.value = part.gain;
    osc.connect(mix).connect(head);
    osc.start(at);
    osc.stop(end);
  }
}

/** Books every note of one bar on the audio clock, the bar starting at `at` (seconds). */
export function scheduleBar(ctx: BaseAudioContext, bus: MusicBus, theme: TableTheme, bar: number, at: number): void {
  const beat = 60 / SONGS[theme].bpm;
  for (const note of SONGS[theme].notes(bar)) playNote(ctx, bus.input, note, at + note.at * beat, note.dur * beat);
}
