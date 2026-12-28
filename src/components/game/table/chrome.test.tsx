// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LanguageProvider } from '@/lib/i18n/context';
import { CornerControls } from './CornerControls';
import { TableDrawer } from './TableDrawer';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('table chrome', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  const render = (node: React.ReactNode): void => {
    act(() => root.render(<LanguageProvider initialLocale="en">{node}</LanguageProvider>));
  };
  const controls = (turn: Parameters<typeof CornerControls>[0]['turn']) => (
    <CornerControls roomCode="ABCD" turn={turn} pauseBusy={false} theme="sunset" onThemeChange={() => {}} />
  );

  it('TurnBadge_OtherPlayer_ShowsTheirNameBesideRoomCode', () => {
    render(controls({ id: 'a', name: 'Ann', mine: false }));
    expect(host.textContent).toContain('Room ABCD');
    expect(host.querySelector('[data-testid="turn-badge"]')?.textContent).toContain("Ann's turn");
  });

  it('TurnBadge_Mine_SaysYourTurn', () => {
    render(controls({ id: 'me', name: 'Me', mine: true }));
    expect(host.querySelector('[data-testid="turn-badge"]')?.textContent).toContain('Your turn');
  });

  it('Practice_ExitLink_SitsBeforeTheTurnBadge', () => {
    render(<MemoryRouter><CornerControls showExit turn={{ id: 'me', name: 'Me', mine: true }} pauseBusy={false} theme="sunset" onThemeChange={() => {}} /></MemoryRouter>);
    const exit = host.querySelector('a[href="/"]');
    expect(exit?.textContent).toBe('Exit');
    // Same flex group as the badge, so the two never overlap.
    expect(exit?.parentElement).toBe(host.querySelector('[data-testid="turn-badge"]')?.parentElement);
  });

  it('MusicSwitch_IsOffUntilTurnedOn', () => {
    localStorage.clear();
    render(controls(null));
    act(() => host.querySelector<HTMLButtonElement>('button[aria-haspopup="true"]')!.click());
    const music = [...host.querySelectorAll<HTMLButtonElement>('[role="switch"]')].find((b) => b.textContent === 'Background music')!;
    expect(music.getAttribute('aria-checked')).toBe('false');
    act(() => music.click());
    expect(music.getAttribute('aria-checked')).toBe('true');
    expect(localStorage.getItem('lc-music')).toBe('1');
    localStorage.clear();
  });

  it('TurnBadge_NoTurn_Hidden', () => {
    render(controls(null));
    expect(host.querySelector('[data-testid="turn-badge"]')).toBeNull();
  });

  it('TableDrawer_Docked_RendersOpenPanelWithoutChatButton', () => {
    const seen: boolean[] = [];
    render(<TableDrawer showBadge docked>{(open) => { seen.push(open); return <p>panel</p>; }}</TableDrawer>);
    expect(host.querySelector('[data-testid="side-dock"]')?.textContent).toBe('panel');
    expect(host.querySelector('button[aria-label="Open chat"]')).toBeNull();
    expect(seen.at(-1)).toBe(true);
  });

  it('TableDrawer_NotDocked_ClosedBehindChatButton', () => {
    const seen: boolean[] = [];
    render(<TableDrawer showBadge>{(open) => { seen.push(open); return <p>panel</p>; }}</TableDrawer>);
    expect(host.querySelector('[data-testid="side-dock"]')).toBeNull();
    expect(host.querySelector('button[aria-label="Open chat"]')).not.toBeNull();
    expect(seen.at(-1)).toBe(false);
  });
});
