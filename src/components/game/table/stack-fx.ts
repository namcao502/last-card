import type { CardKind, LogEntry } from '@last-card/engine';

export type StackFxKind = 'shield' | 'counter' | 'reverse' | 'x2' | 'halve';

/** One stack-card effect to show, read from a new log entry. */
export interface StackFx {
  kind: StackFxKind;
  actorId: string;
  seq: number;
  /** False for a shield / counter answering a bomb: there is no stack to move around the table. */
  onStack: boolean;
  /** Cards drawn by a /2. */
  drew?: number;
}

/** Card kinds whose play (or recycled copy) gets an effect. */
const KIND_FX: Partial<Record<CardKind, StackFxKind>> = {
  shield: 'shield', counter: 'counter', reverseDraw: 'reverse', mult: 'x2', div: 'halve',
};

/** The effect a play entry earns; a recycle takes the kind of the card its "copied" detail line carries. */
function playFx(e: LogEntry, next: LogEntry | undefined): StackFxKind | undefined {
  const cards = e.cards ?? [];
  if (cards.some((c) => c.kind === 'mult')) return 'x2';
  const lead = cards[0];
  if (!lead) return undefined;
  if (lead.kind === 'recycle') {
    const copied = next?.detail ? next.cards?.[0] : undefined;
    return copied ? KIND_FX[copied.kind] : undefined;
  }
  return KIND_FX[lead.kind];
}

/** Effects for log entries newer than `afterSeq`, oldest first. */
export function stackFxFrom(log: readonly LogEntry[], afterSeq: number): StackFx[] {
  const out: StackFx[] = [];
  log.forEach((e, i) => {
    if (e.seq <= afterSeq || e.detail) return;
    const onStack = e.stackId !== undefined;
    if (e.kind === 'shield' || e.kind === 'counter') {
      out.push({ kind: e.kind, actorId: e.actorId, seq: e.seq, onStack });
      return;
    }
    if (e.kind !== 'play') return;
    const next = log[i + 1];
    const kind = playFx(e, next);
    if (!kind) return;
    const fx: StackFx = { kind, actorId: e.actorId, seq: e.seq, onStack };
    if (kind === 'halve') fx.drew = next?.detail ? (next.cards?.length ?? 0) : 0;
    out.push(fx);
  });
  return out;
}
