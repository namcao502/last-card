// @vitest-environment jsdom
import { act } from 'react';
import { vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { notionistsUri } from '@/lib/avatar-drawing';
import { PlayerAvatar } from './PlayerAvatar';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('PlayerAvatar', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  const img = (): HTMLImageElement => host.querySelector('img')!;

  it('PlayerAvatar_PhotoUrl_RendersPhoto', () => {
    act(() => root.render(<PlayerAvatar id="u1" name="Ann" photoUrl="https://lh3.googleusercontent.com/a/x=s96-c" />));
    expect(img().getAttribute('src')).toBe('https://lh3.googleusercontent.com/a/x=s96-c');
    expect(img().getAttribute('referrerpolicy')).toBe('no-referrer');
  });

  // The drawing module loads on demand: wait for the <img> that replaces the initial.
  const drawn = async (): Promise<HTMLImageElement> => {
    // Each act() flushes the state update from a resolved import; waiting inside one act would never see it.
    await vi.waitFor(async () => {
      await act(async () => {});
      if (!host.querySelector('img')) throw new Error('not drawn yet');
    }, { timeout: 15_000 });
    return img();
  };

  it('PlayerAvatar_NoPhoto_ShowsInitialThenNotionistsBySeed', { timeout: 20_000 }, async () => {
    act(() => root.render(<PlayerAvatar id="u-fresh" name="zed" />));
    expect(host.querySelector('[data-testid="avatar-initial"]')?.textContent).toBe('Z');
    await drawn();
    expect(img().getAttribute('src')).toBe(notionistsUri('u-fresh'));
  });

  it('PlayerAvatar_FallsBackOnImageError', async () => {
    act(() => root.render(<PlayerAvatar id="u1" name="Ann" photoUrl="https://lh3.googleusercontent.com/a/x=s96-c" />));
    act(() => { img().dispatchEvent(new Event('error')); });
    await drawn();
    expect(img().getAttribute('src')).toBe(notionistsUri('u1'));
  });

  it('PlayerAvatar_PhotoUrlChanges_ResetsError', () => {
    const first = 'https://lh3.googleusercontent.com/a/one';
    const second = 'https://lh3.googleusercontent.com/a/two';
    act(() => root.render(<PlayerAvatar id="u1" name="Ann" photoUrl={first} />));
    act(() => { img().dispatchEvent(new Event('error')); });
    act(() => root.render(<PlayerAvatar id="u1" name="Ann" photoUrl={second} />));
    expect(img().getAttribute('src')).toBe(second);
  });
});
