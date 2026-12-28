// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TableTheme } from '../theme';

/** Just enough Web Audio: gains remember where they are heading, oscillators are counted. */
class FakeParam { value = 0; target = 0; setValueAtTime(v: number) { this.value = v; } linearRampToValueAtTime(v: number) { this.target = v; } exponentialRampToValueAtTime() {} cancelScheduledValues() {} }
class FakeNode {
  gain = new FakeParam(); frequency = new FakeParam(); detune = new FakeParam(); delayTime = new FakeParam(); type = '';
  start() { audio.notes += 1; } stop() {}
  connect(to: FakeNode) { if (to === audio.speakers) audio.buses.push(this); return to; }
  disconnect() { audio.buses = audio.buses.filter((b) => b !== this); }
}
const audio = { notes: 0, buses: [] as FakeNode[], speakers: new FakeNode() };
class FakeContext {
  state = 'running'; destination = audio.speakers;
  get currentTime() { return Date.now() / 1000; }
  resume() { return Promise.resolve(); }
  createGain() { return new FakeNode(); } createOscillator() { return new FakeNode(); }
  createDelay() { return new FakeNode(); } createBiquadFilter() { return new FakeNode(); }
}
vi.stubGlobal('AudioContext', FakeContext);
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const { useTableMusic } = await import('./useTableMusic');
const { isMusicOn, setMusicOn } = await import('./player');

function Table({ theme, quiet }: { theme: TableTheme; quiet: boolean }) { useTableMusic(theme, quiet); return null; }

describe('table music', () => {
  let root: Root;
  const render = (theme: TableTheme, quiet = false): void => act(() => root.render(<Table theme={theme} quiet={quiet} />));
  const wait = (ms: number): void => act(() => { vi.advanceTimersByTime(ms); });
  const show = (state: 'visible' | 'hidden'): void => act(() => {
    Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  beforeEach(() => { vi.useFakeTimers({ now: 1_000 }); localStorage.clear(); audio.notes = 0; audio.buses = []; root = createRoot(document.createElement('div')); });
  afterEach(() => { act(() => root.unmount()); vi.advanceTimersByTime(2_000); vi.useRealTimers(); });

  it('OffByDefault_PlaysNothing', () => {
    expect(isMusicOn()).toBe(false);
    render('tea');
    wait(5_000);
    expect(audio.notes).toBe(0);
  });

  it('TurnedOn_KeepsPlaying_ThenOffFadesAndLetsGo', () => {
    render('neon');
    act(() => setMusicOn(true));
    const first = audio.notes;
    expect(first).toBeGreaterThan(0);
    wait(10_000);
    expect(audio.notes).toBeGreaterThan(first);
    act(() => setMusicOn(false));
    expect(audio.buses[0].gain.target).toBe(0);
    wait(1_000);
    expect(audio.buses).toHaveLength(0);
    const last = audio.notes;
    wait(10_000);
    expect(audio.notes).toBe(last);
  });

  it('ThemeChange_CrossfadesToOneTune', () => {
    setMusicOn(true);
    render('sunset');
    render('tea');
    expect(audio.buses.map((b) => b.gain.target > 0)).toEqual([false, true]);
    wait(1_000);
    expect(audio.buses).toHaveLength(1);
  });

  it('Quiet_TurnsItDown_AndHiddenTabStopsIt', () => {
    setMusicOn(true);
    render('sunset');
    const loud = audio.buses[0].gain.target;
    render('sunset', true);
    expect(audio.buses).toHaveLength(1);
    expect(audio.buses[0].gain.target).toBeLessThan(loud);
    show('hidden');
    wait(1_000);
    expect(audio.buses).toHaveLength(0);
    show('visible');
    expect(audio.buses).toHaveLength(1);
  });
});
