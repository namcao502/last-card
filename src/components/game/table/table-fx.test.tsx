// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TableFx, type TableFxEvent } from './TableFx';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('TableFx', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    // The table the effects are measured against: two seats and the discard pile.
    document.body.innerHTML = '<div data-seat-id="a"></div><div data-seat-id="b"></div><div data-testid="discard-pile"></div>';
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  });
  afterEach(() => { act(() => root.unmount()); document.body.innerHTML = ''; });

  const render = (fx: TableFxEvent | null): void => { act(() => root.render(<TableFx fx={fx} />)); };
  const q = (id: string) => document.body.querySelector(`[data-testid="${id}"]`);
  const ev = (over: Partial<TableFxEvent>): TableFxEvent =>
    ({ key: 1, kind: 'shield', actorId: 'a', toId: 'b', amount: 6, onStack: true, ...over });

  it('TableFx_None_RendersNothing', () => {
    render(null);
    expect(q('table-fx')).toBeNull();
  });

  it('TableFx_ShieldOnAStack_BubblesTheActorAndSendsTheStackOn', () => {
    render(ev({}));
    expect(q('fx-shield')).not.toBeNull();
    expect(q('fx-flight')?.textContent).toBe('+6');
  });

  it('TableFx_ShieldOnABomb_OnlyBubbles', () => {
    render(ev({ onStack: false }));
    expect(q('fx-shield')).not.toBeNull();
    expect(q('fx-flight')).toBeNull();
  });

  it('TableFx_Counter_BurstsAndBouncesTheStackBack', () => {
    render(ev({ kind: 'counter' }));
    expect(q('fx-counter')).not.toBeNull();
    expect(q('fx-flight')?.getAttribute('data-path')).toBe('ricochet');
  });

  it('TableFx_Halve_SplitsAtThePileAndSendsTheHalfToTheActor', () => {
    render(ev({ kind: 'halve', toId: 'a', amount: 3 }));
    expect(q('fx-halve')).not.toBeNull();
    expect(q('fx-flight')?.textContent).toBe('+3');
  });

  it('TableFx_X2AndReverse_ShowAtThePile', () => {
    render(ev({ kind: 'x2' }));
    expect(q('fx-x2')).not.toBeNull();
    render(ev({ key: 2, kind: 'reverse' }));
    expect(q('fx-reverse')).not.toBeNull();
  });

  it('TableFx_MissingSeat_SkipsThePiecesItCannotPlace', () => {
    render(ev({ actorId: 'gone', toId: 'b' }));
    expect(q('fx-shield')).toBeNull();
    expect(q('fx-flight')).toBeNull();
  });
});
