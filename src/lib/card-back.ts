import type { AchievementId, CardBackId } from '@last-card/protocol';
import { CARD_BACK_REWARDS } from '@last-card/protocol/achievements';

// A local copy: importing values from the protocol package would pull zod into the landing bundle.
// `satisfies` keeps it in step with the protocol's list.
export const CARD_BACKS = ['classic', 'navy', 'forest', 'gold', 'royal', 'ember', 'midnight'] as const satisfies readonly CardBackId[];

export const CARD_BACK_KEY = 'lc-card-back';
const DEFAULT_CARD_BACK: CardBackId = 'classic';

/** The card back an achievement unlocks, if any. */
export function rewardBackOf(id: AchievementId): CardBackId | undefined {
  return CARD_BACKS.find((back) => CARD_BACK_REWARDS[back] === id);
}

function isCardBack(v: unknown): v is CardBackId {
  return typeof v === 'string' && (CARD_BACKS as readonly string[]).includes(v);
}

export function readCardBack(): CardBackId {
  try {
    const v = localStorage.getItem(CARD_BACK_KEY);
    return isCardBack(v) ? v : DEFAULT_CARD_BACK;
  } catch {
    return DEFAULT_CARD_BACK;
  }
}

/** Colour and art are CSS variables keyed off data-card-back (globals.css), set here on <html>; "classic" removes it (follows the table theme). */
export function applyCardBack(back: CardBackId): void {
  const root = document.documentElement;
  if (back === DEFAULT_CARD_BACK) root.removeAttribute('data-card-back');
  else root.setAttribute('data-card-back', back);
}

export function writeCardBack(back: CardBackId): void {
  try { localStorage.setItem(CARD_BACK_KEY, back); } catch { /* storage blocked: lasts for the session only */ }
  applyCardBack(back);
}
