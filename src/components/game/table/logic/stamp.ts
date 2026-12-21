import type { CardColor, LogEntry } from '@last-card/engine';
import type { Dict } from '@/lib/i18n';

export interface StampInfo { text: string; color: CardColor }

/** The stamp for one new log entry, or null when the move is ordinary. */
export function stampFor(entry: LogEntry, t: Dict): StampInfo | null {
  if (entry.detail) return null;
  if (entry.kind === 'shield') return { text: t.stamp.shield, color: 'black' };
  if (entry.kind === 'counter') return { text: t.stamp.counter, color: 'black' };
  if (entry.kind !== 'play' || entry.detail || !entry.cards || entry.cards.length === 0) return null;
  const cards = entry.cards;
  const lead = cards[0];
  if (lead.kind === 'bomb') return { text: t.stamp.bomb, color: 'black' };
  if (lead.kind === 'duel') return { text: t.stamp.duel, color: lead.color };
  if (lead.kind === 'swap') return { text: t.stamp.swap, color: lead.color };
  if (lead.kind === 'steal') return { text: t.stamp.steal, color: lead.color };
  if (cards.length >= 3) return { text: t.stamp.run, color: lead.color };
  if (cards.length === 2 && lead.value !== null && lead.value === cards[1].value) return null;
  if (lead.kind === 'draw' && lead.value !== null && lead.value >= 10) return { text: `+${lead.value}`, color: lead.color };
  if (lead.kind === 'reverseDraw' && lead.value === 10) return { text: '+10', color: lead.color };
  return null;
}
