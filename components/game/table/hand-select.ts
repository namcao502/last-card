import type { Card } from '@last-card/engine';
import { comboMates, type ComboContext } from './combo';

export interface SelectionStep {
  /** New selection (first id is the lead); null = none. */
  selection: string[] | null;
  /** Ids to play right away (a tapped card with no combo mates). */
  playNow: string[] | null;
  shake: boolean;
}

/** Reducer for one tap on a hand card. */
export function nextSelection(
  selection: string[] | null,
  tapped: Card,
  hand: Card[],
  ctx: ComboContext,
  isPlayable: (c: Card) => boolean,
): SelectionStep {
  if (selection === null || selection.length === 0) {
    if (!isPlayable(tapped)) return { selection: null, playNow: null, shake: true };
    if (comboMates(hand, tapped, ctx).length === 0) return { selection: null, playNow: [tapped.id], shake: false };
    return { selection: [tapped.id], playNow: null, shake: false };
  }
  if (tapped.id === selection[0]) return { selection: null, playNow: null, shake: false };
  if (selection.includes(tapped.id)) {
    return { selection: selection.filter((id) => id !== tapped.id), playNow: null, shake: false };
  }
  const pool = new Set(selection.flatMap((id) => {
    const card = hand.find((c) => c.id === id);
    return card ? comboMates(hand, card, ctx) : [];
  }));
  if (pool.has(tapped.id)) return { selection: [...selection, tapped.id], playNow: null, shake: false };
  return { selection, playNow: null, shake: true };
}
