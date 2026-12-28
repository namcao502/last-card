import type { Card, CardColor, CardKind, LogEntry } from '@last-card/engine';

export type FxKind =
  | 'shield' | 'counter' | 'reverse' | 'x2' | 'halve'
  | 'skip' | 'playAgain' | 'wild' | 'bomb' | 'duel' | 'steal' | 'gift' | 'swap' | 'eye' | 'drawUntil'
  | 'recycle';

/** One table effect to show, read from a new log entry. */
export interface FxEvent {
  kind: FxKind;
  actorId: string;
  seq: number;
  /** False for a shield / counter answering a bomb: there is no stack to move around the table. */
  onStack: boolean;
  /** The seat a targeted card hit (skip, steal, gift, swap, eye, duel, draw-until-color). */
  targetId?: string;
  /** Colour the play chose, for the colour wave. */
  color?: CardColor;
  /** Cards drawn by a /2. */
  drew?: number;
  /** The card a recycle copied; the effect itself is that card's. */
  recycled?: Card;
}

/** Card kinds whose play (or recycled copy) gets an effect. A swap waits for its target: see fxEventsFrom. */
const KIND_FX: Partial<Record<CardKind, FxKind>> = {
  shield: 'shield', counter: 'counter', reverseDraw: 'reverse', mult: 'x2', div: 'halve',
  skip: 'skip', playAgain: 'playAgain', wild: 'wild', bomb: 'bomb', duel: 'duel',
  steal: 'steal', gift: 'gift', eye: 'eye', drawUntilColor: 'drawUntil',
};

/** The detail lines that follow entry `i` (its consequences), up to the next main entry. */
function detailsAfter(log: readonly LogEntry[], i: number): LogEntry[] {
  const out: LogEntry[] = [];
  for (let j = i + 1; j < log.length && log[j].detail; j++) out.push(log[j]);
  return out;
}

function playEvent(e: LogEntry, details: LogEntry[]): FxEvent | null {
  const cards = e.cards ?? [];
  const base = { actorId: e.actorId, seq: e.seq, onStack: e.stackId !== undefined };
  if (cards.some((c) => c.kind === 'mult')) return { ...base, kind: 'x2' };
  const lead = cards[0];
  if (!lead) return null;
  const recycled = lead.kind === 'recycle' ? details[0]?.cards?.[0] : undefined;
  if (lead.kind === 'recycle' && !recycled) return null;
  const effective = recycled ?? lead;
  const kind = KIND_FX[effective.kind] ?? (recycled ? 'recycle' : undefined);
  if (!kind) return null;
  const fx: FxEvent = { ...base, kind };
  const targetId = details.find((d) => d.targetId)?.targetId;
  if (targetId) fx.targetId = targetId;
  if (e.chosenColor) fx.color = e.chosenColor;
  if (recycled) fx.recycled = recycled;
  if (kind === 'halve') fx.drew = details[0]?.cards?.length ?? 0;
  return fx;
}

/** Effects for log entries newer than `afterSeq`, oldest first. */
export function fxEventsFrom(log: readonly LogEntry[], afterSeq: number): FxEvent[] {
  const out: FxEvent[] = [];
  log.forEach((e, i) => {
    if (e.seq <= afterSeq) return;
    // The hands only fly once the target has accepted, which the engine logs as a detail line.
    if (e.detail && e.targetId && e.text.startsWith('swapped hands')) {
      out.push({ kind: 'swap', actorId: e.actorId, seq: e.seq, onStack: false, targetId: e.targetId });
      return;
    }
    if (e.detail) return;
    if (e.kind === 'shield' || e.kind === 'counter') {
      out.push({ kind: e.kind, actorId: e.actorId, seq: e.seq, onStack: e.stackId !== undefined });
      return;
    }
    if (e.kind !== 'play') return;
    const fx = playEvent(e, detailsAfter(log, i));
    if (fx) out.push(fx);
  });
  return out;
}
