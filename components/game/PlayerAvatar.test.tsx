// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { notionistsUri } from '@/lib/avatar';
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

  it('PlayerAvatar_NoPhoto_UsesNotionistsBySeed', () => {
    act(() => root.render(<PlayerAvatar id="u1" name="Ann" />));
    expect(img().getAttribute('src')).toBe(notionistsUri('u1'));
  });

  it('PlayerAvatar_FallsBackOnImageError', () => {
    act(() => root.render(<PlayerAvatar id="u1" name="Ann" photoUrl="https://lh3.googleusercontent.com/a/x=s96-c" />));
    act(() => { img().dispatchEvent(new Event('error')); });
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
