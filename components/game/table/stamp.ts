import type { CardColor, LogEntry } from '@last-card/engine';
import type { Dict } from '@/lib/i18n';

export interface StampInfo { text: string; color: CardColor }

/** The stamp for one new log entry, or null when the move is ordinary. */
export function stampFor(entry: LogEntry, t: Dict): StampInfo | null {
  if (entry.kind !== 'play' || entry.detail || !entry.cards || entry.cards.length === 0) return null;
  const cards = entry.cards;
  const lead = cards[0];
  if (lead.kind === 'bomb') return { text: t.stamp.bomb, color: 'black' };
  if (cards.length >= 3) return { text: t.stamp.run, color: lead.color };
  if (cards.length === 2 && lead.value !== null && lead.value === cards[1].value) {
    return { text: t.stamp.pair, color: lead.color };
  }
  if (cards.some((c) => c.kind === 'mult')) return { text: 'x2!', color: lead.color };
  if (lead.kind === 'draw' && lead.value !== null && lead.value >= 4) return { text: `+${lead.value}`, color: lead.color };
  if (entry.chosenColor) return { text: t.colors[entry.chosenColor], color: entry.chosenColor };
  return null;
}
