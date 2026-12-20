import { useEffect, useRef, type ReactNode } from 'react';
import { Ban, Crown, CornerDownRight, Shield, Undo2, UserX } from 'lucide-react';
import type { Card, CardColor, LogEntry } from '@last-card/engine';
import { GameCard } from './GameCard';
import { PlayerAvatar } from './PlayerAvatar';
import { CARD_COLORS } from '@/lib/constants';
import type { SeatRow } from '@/lib/hooks/useRoom';
import { useT } from '@/lib/i18n/context';
import { logText } from '@/lib/log-text';
import { cn } from '@/lib/utils';

// Distinct, bright name colors so each player is easy to track in the log. Assigned by seat
// order (collision-free up to 10 seats); non-player/system entries fall back to brand yellow.
const NAME_COLORS = ['#f4c430', '#4ade80', '#60a5fa', '#f87171', '#fbbf24', '#a78bfa', '#f472b6', '#22d3ee', '#a3e635', '#e879f9'];

/** Tolerates arrays arriving as keyed objects; restores a dense array. */
function toArr<T>(v: unknown): T[] {
  if (Array.isArray(v)) return v.filter((x) => x != null) as T[];
  if (v && typeof v === 'object')
    return Object.keys(v as Record<string, T>)
      .sort((a, b) => Number(a) - Number(b))
      .map((k) => (v as Record<string, T>)[k])
      .filter((x) => x != null);
  return [];
}

/** One action and the consequence lines the engine wrote right after it. */
interface Turn { head: LogEntry; details: LogEntry[] }
/** A run of consecutive turns sharing one draw-stack `stackId`, or a single standalone turn. */
interface Block { key: string; stackId?: number; turns: Turn[] }

function groupEntries(entries: LogEntry[]): Block[] {
  const turns: Turn[] = [];
  for (const e of entries) {
    const last = turns[turns.length - 1];
    // A detail line belongs to the action before it; one at the very top (log trimmed) stands alone.
    if (e.detail && last) last.details.push(e);
    else turns.push({ head: e, details: [] });
  }
  const blocks: Block[] = [];
  for (const turn of turns) {
    const last = blocks[blocks.length - 1];
    const stackId = turn.head.stackId;
    // Key off the first row's seq (always unique), never stackId: a stale/duplicated
    // chainId from older state would otherwise collide and trigger React's duplicate-key warning.
    if (stackId != null && last && last.stackId === stackId) last.turns.push(turn);
    else blocks.push({ key: `b-${turn.head.seq}`, stackId: stackId ?? undefined, turns: [turn] });
  }
  return blocks;
}

function ColorChip({ color }: { color: CardColor }) {
  const t = useT();
  // Swatch + localized name so a chosen/set color (e.g. after a wild) is clearly readable in history.
  return (
    <span className="inline-flex items-center gap-1 rounded-full border bg-card px-1.5 py-0.5 align-middle text-[11px] font-semibold">
      <span className="inline-block h-3 w-3 rounded-sm border border-white/40" style={{ backgroundColor: CARD_COLORS[color] }} aria-hidden />
      {t.colors[color]}
    </span>
  );
}

/** Right-hand badge: what kind of action this was, at a glance. */
function KindBadge({ e }: { e: LogEntry }) {
  const t = useT();
  const pill = (cls: string, content: ReactNode) => (
    <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold tabular-nums', cls)}>{content}</span>
  );
  if (e.kind === 'draw' && (e.drawCount ?? 0) > 0) return pill('bg-lc-red text-white', `+${e.drawCount}`);
  if (e.kind === 'shield') return pill('bg-lc-ink text-lc-ivory', <Shield aria-label={t.cards.shield.name} className="h-3.5 w-3.5" />);
  if (e.kind === 'counter') return pill('bg-lc-ink text-lc-ivory', <Undo2 aria-label={t.cards.counter.name} className="h-3.5 w-3.5" />);
  if (e.kind === 'skip') return pill('bg-muted text-muted-foreground', <Ban aria-hidden className="h-3.5 w-3.5" />);
  if (e.kind === 'eliminate') return pill('bg-lc-red text-white', <UserX aria-hidden className="h-3.5 w-3.5" />);
  if (e.kind === 'win') return pill('bg-[var(--frame2)] text-lc-ink', <Crown aria-hidden className="h-3.5 w-3.5" />);
  return null;
}

function TurnRow({ turn, seat, color }: { turn: Turn; seat?: SeatRow; color?: string }) {
  const t = useT();
  const e = turn.head;
  const cards = toArr<Card>(e.cards);
  // Join/leave notes are quiet one-liners, not turns.
  if (e.kind === 'system' && !e.detail) {
    return <p className="py-0.5 text-center text-xs text-muted-foreground">{e.actorName} {logText(e, t)}</p>;
  }
  return (
    <div className={cn('flex gap-2.5 rounded-lg px-2 py-2', e.kind === 'win' && 'bg-[var(--frame2)]/25')}>
      {/* The ring carries the seat colour, so a player is easy to follow down the list. */}
      <span className="h-9 w-9 shrink-0 rounded-full p-0.5" style={{ backgroundColor: color ?? 'var(--border)' }}>
        <PlayerAvatar id={e.actorId} name={e.actorName} photoUrl={seat?.photoUrl} className="h-8 w-8" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <p className="min-w-0 flex-1 text-sm leading-snug">
            {!e.detail && <b className="font-semibold">{e.actorName}</b>} <span className="text-muted-foreground">{logText(e, t)}</span>
          </p>
          <KindBadge e={e} />
        </div>
        {(cards.length > 0 || e.chosenColor) && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            {cards.map((c) => <GameCard key={c.id} card={c} small />)}
            {e.chosenColor && <ColorChip color={e.chosenColor} />}
          </div>
        )}
        {turn.details.map((d) => (
          <div key={d.seq} className="mt-1 flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
            <CornerDownRight aria-hidden className="h-3.5 w-3.5 shrink-0 opacity-60" />
            <span>{logText(d, t)}</span>
            {d.chosenColor && <ColorChip color={d.chosenColor} />}
            {toArr<Card>(d.cards).map((c) => <GameCard key={c.id} card={c} small />)}
          </div>
        ))}
      </div>
    </div>
  );
}

export function GameLog({ log, seats, embedded }: { log: readonly LogEntry[]; seats: SeatRow[]; embedded?: boolean }) {
  const t = useT();
  const entries = toArr<LogEntry>(log);
  const blocks = groupEntries(entries);
  const scrollRef = useRef<HTMLDivElement>(null);
  // Stable per-player color, keyed by seat order.
  const colorOf = (id: string) => {
    const i = seats.findIndex((s) => s.id === id);
    return i >= 0 ? NAME_COLORS[i % NAME_COLORS.length] : undefined;
  };

  // Keep the newest entry in view as history grows. Key on the latest seq, not the
  // entry count: the engine caps the log (LOG_MAX), so once full the length stops
  // changing while new moves keep arriving. rAF lets the new row paint before we scroll.
  const lastSeq = entries.length ? entries[entries.length - 1].seq : -1;
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const id = requestAnimationFrame(() => { el.scrollTop = el.scrollHeight; });
    return () => cancelAnimationFrame(id);
  }, [lastSeq]);

  return (
    <div className={embedded ? 'flex h-full min-h-0 flex-col' : 'flex h-[440px] flex-col rounded-xl border bg-card'}>
      {!embedded && <div className="border-b px-4 py-3 font-bold">{t.game.historyTitle}</div>}
      <div ref={scrollRef} className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-auto px-2 py-2">
        {entries.length === 0 && <p className="px-2 text-sm text-muted-foreground">{t.game.emptyHistory}</p>}
        {blocks.map((b) => {
          const rows = b.turns.map((turn) => (
            <TurnRow key={turn.head.seq} turn={turn} seat={seats.find((s) => s.id === turn.head.actorId)} color={colorOf(turn.head.actorId)} />
          ));
          return b.stackId != null ? (
            <div key={b.key} className="rounded-xl border border-lc-red/30 border-l-4 border-l-lc-red bg-lc-red/5 py-1">
              <div className="px-2 pt-1 text-[10px] font-bold uppercase tracking-wide text-lc-red">{t.game.drawChain}</div>
              {rows}
            </div>
          ) : (
            <div key={b.key} className="rounded-xl bg-card shadow-[inset_0_0_0_1px_var(--border)]">{rows}</div>
          );
        })}
      </div>
    </div>
  );
}
