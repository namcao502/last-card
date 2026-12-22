// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ThemeScenery } from './ThemeScenery';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('ThemeScenery', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  it.each(['sunset', 'neon', 'tea'] as const)('renders the %s scenery, decorative only', (theme) => {
    act(() => root.render(<ThemeScenery theme={theme} />));
    const scene = host.querySelector(`[data-testid="scenery-${theme}"]`);
    expect(scene).not.toBeNull();
    expect(scene?.getAttribute('aria-hidden')).toBe('true');
    expect(host.querySelectorAll('[data-testid^="scenery-"]')).toHaveLength(1);
  });
});
