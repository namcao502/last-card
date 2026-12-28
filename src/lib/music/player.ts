import { notifySettingChanged } from '../hooks/useStoredSetting';
import { audioContext } from '../sound';
import type { TableTheme } from '../theme';
import { barSeconds, SONGS } from './songs';
import { createBus, scheduleBar, type MusicBus } from './synth';

const STORAGE_KEY = 'lc-music';

/** Off until the player turns it on: many play at work. */
export function isMusicOn(): boolean {
  try { return localStorage.getItem(STORAGE_KEY) === '1'; } catch { return false; }
}

export function setMusicOn(on: boolean): void {
  try { localStorage.setItem(STORAGE_KEY, on ? '1' : '0'); } catch { /* storage blocked: the choice is not kept */ }
  notifySettingChanged();
}

const TICK_MS = 250;
/** A bar is booked this long before it starts, so a busy page does not make the music stumble. */
const AHEAD_S = 1;
const FADE_IN_S = 1.5;
const FADE_OUT_S = 0.8;
const QUIET_S = 0.5;
/** Share of the volume left while the player should listen to the game instead. */
const QUIET_SHARE = 0.45;

interface Playing { theme: TableTheme; ctx: AudioContext; bus: MusicBus; timer: ReturnType<typeof setInterval>; nextAt: number }

let playing: Playing | null = null;
let quiet = false;
/** The next bar of each tune, so coming back to it carries on instead of starting over. */
const nextBar: Record<TableTheme, number> = { sunset: 0, neon: 0, tea: 0 };

/** Glides the volume from wherever it is now. */
function fadeTo(p: Playing, share: number, seconds: number): void {
  const now = p.ctx.currentTime;
  p.bus.out.gain.cancelScheduledValues(now);
  p.bus.out.gain.setValueAtTime(p.bus.out.gain.value, now);
  p.bus.out.gain.linearRampToValueAtTime(p.bus.level * share, now + seconds);
}

function tick(p: Playing): void {
  const now = p.ctx.currentTime;
  if (p.nextAt < now) p.nextAt = now + 0.1; // the page slept: pick up from here
  while (p.nextAt < now + AHEAD_S) {
    scheduleBar(p.ctx, p.bus, p.theme, nextBar[p.theme], p.nextAt);
    nextBar[p.theme] += 1;
    p.nextAt += barSeconds(SONGS[p.theme]);
  }
}

/** Browsers keep audio suspended until the page is touched; the first tap or key lets it start. */
function wakeOnGesture(ctx: AudioContext): void {
  const wake = (): void => {
    void ctx.resume();
    window.removeEventListener('pointerdown', wake);
    window.removeEventListener('keydown', wake);
  };
  window.addEventListener('pointerdown', wake);
  window.addEventListener('keydown', wake);
}

/** Plays the theme's tune, fading out whichever was on. Silent no-op without Web Audio. */
export function startMusic(theme: TableTheme): void {
  if (playing?.theme === theme) return;
  stopMusic();
  try {
    const ctx = audioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') { void ctx.resume(); wakeOnGesture(ctx); }
    const p: Playing = { theme, ctx, bus: createBus(ctx, theme), nextAt: ctx.currentTime + 0.1, timer: setInterval(() => tick(p), TICK_MS) };
    playing = p;
    fadeTo(p, quiet ? QUIET_SHARE : 1, FADE_IN_S);
    tick(p);
  } catch {
    // audio can fail (no device): never break the game over music
  }
}

export function stopMusic(): void {
  const p = playing;
  if (!p) return;
  playing = null;
  clearInterval(p.timer);
  fadeTo(p, 0, FADE_OUT_S);
  // Notes already booked go silent with the bus.
  setTimeout(() => p.bus.out.disconnect(), FADE_OUT_S * 1000 + 100);
}

/** Turns the music down while something needs the player's attention. */
export function setMusicQuiet(on: boolean): void {
  if (quiet === on) return;
  quiet = on;
  if (playing) fadeTo(playing, on ? QUIET_SHARE : 1, QUIET_S);
}
