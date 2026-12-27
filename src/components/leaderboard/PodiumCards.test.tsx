// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { LeaderboardEntry } from '@last-card/protocol';
import { PodiumCards } from './PodiumCards';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const entry = (name: string): LeaderboardEntry => ({ uid: name, name, photoUrl: null, wins: 1, games: 1, badge: null });

describe('PodiumCards', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  const namesFor = (rows: LeaderboardEntry[]) => {
    act(() => root.render(<PodiumCards rows={rows} theme="sunset" />));
    return [...host.querySelectorAll('[data-testid="podium-player"]')].map((el) => el.textContent);
  };
  const faceDown = () => host.querySelectorAll('[data-glyph="LC"]').length;

  it('TopThree_FirstPlaceInTheMiddle_FourthLeftOut', () => {
    const names = namesFor(['Ann', 'Ben', 'Cat', 'Dan'].map(entry));
    expect(names).toHaveLength(3);
    ['Ben', 'Ann', 'Cat'].forEach((name, i) => expect(names[i]).toContain(name));
    expect(faceDown()).toBe(0);
  });

  it('UnclaimedPlaces_StayFaceDown', () => {
    expect(namesFor([entry('Ann')])).toHaveLength(1);
    expect(faceDown()).toBe(2);
    expect(namesFor([])).toHaveLength(0);
    expect(faceDown()).toBe(3);
  });
});
