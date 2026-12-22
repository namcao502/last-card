// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readTableTheme, THEME_STORAGE_KEY, useTableTheme, writeTableTheme } from '../theme';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Probe() {
  const [theme] = useTableTheme();
  return <span>{theme}</span>;
}

describe('useStoredSetting', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => { localStorage.clear(); host = document.createElement('div'); document.body.append(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  it('useTableTheme_ThisTabWrites_Rerenders', () => {
    act(() => root.render(<Probe />));
    expect(host.textContent).toBe('sunset');
    act(() => writeTableTheme('neon'));
    expect(host.textContent).toBe('neon');
  });

  it('useTableTheme_OtherTabWrites_RerendersOnStorageEvent', () => {
    act(() => root.render(<Probe />));
    // Another tab: storage changes underneath, then the browser fires 'storage' here.
    localStorage.setItem(THEME_STORAGE_KEY, 'tea');
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: THEME_STORAGE_KEY })); });
    expect(host.textContent).toBe('tea');
    expect(readTableTheme()).toBe('tea');
  });
});
