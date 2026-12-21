// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ImpactFx } from './Effects';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('ImpactFx', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  const render = (node: React.ReactNode): void => { act(() => root.render(node)); };

  it('ImpactFx_NoImpact_RendersNothing', () => {
    render(<ImpactFx impact={null} />);
    expect(host.querySelector('[data-testid="impact-fx"]')).toBeNull();
  });

  it('ImpactFx_LightTier_HasNoRingsCracksOrFlash', () => {
    render(<ImpactFx impact={{ key: 1, tier: 1 }} />);
    expect(host.querySelector('[data-testid="impact-fx"]')).not.toBeNull();
    expect(host.querySelectorAll('.impact-ring')).toHaveLength(0);
    expect(host.querySelector('.impact-cracks')).toBeNull();
    expect(host.querySelector('.impact-flash')).toBeNull();
  });

  it('ImpactFx_HeaviestTier_HasTwoRingsCracksAndFlash', () => {
    render(<ImpactFx impact={{ key: 2, tier: 4 }} />);
    expect(host.querySelectorAll('.impact-ring')).toHaveLength(2);
    expect(host.querySelector('.impact-cracks')).not.toBeNull();
    expect(host.querySelector('.impact-flash')).not.toBeNull();
  });
});
