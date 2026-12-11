import type React from 'react';
import { cn } from '@/lib/utils';
import { TIMING } from '@/lib/constants';
import { useT } from '@/lib/i18n/context';
import { useServerNow } from './source/useServerNow';
import { CardBack } from './CardBack';
import type { SeatRow, PresenceInfo } from '@/lib/hooks/useRoom';

interface RoundTableProps {
  seats: SeatRow[];                       // all seats, already sorted by seatIndex
  myId: string;
  direction: number;                      // pub.direction: 1 = clockwise, -1 = counter-clockwise
  presence: Record<string, PresenceInfo>;
  accent?: string;                        // current active color (hex/css var) tinting the felt
  callout?: { seatId: string; text: string; seq: number } | null;  // transient action label over a seat
  children: React.ReactNode;              // center cluster: draw + discard + pending
}

// Seat ring radius as a percentage of the (square) container.
const SEAT_RADIUS = 40;

/** Position on the ring for seat `k` of `n`, going clockwise from the bottom so
 *  that increasing seatIndex matches direction === 1 (the clockwise glyph). */
function seatPos(k: number, n: number): { left: string; top: string } {
  const a = (k / n) * 2 * Math.PI;
  const left = 50 - SEAT_RADIUS * Math.sin(a);
  const top = 50 + SEAT_RADIUS * Math.cos(a);
  return { left: `${left}%`, top: `${top}%` };
}

export function RoundTable({ seats, myId, direction, presence, accent, callout, children }: RoundTableProps) {
  // Eliminated players (status 'out') stay seated but dimmed; true spectators
  // (isAudience) are not at the table. Rotate so I sit at the bottom (k=0).
  const participants = seats.filter((s) => !s.isAudience);
  const mi = participants.findIndex((s) => s.id === myId);
  const ordered = mi >= 0 ? [...participants.slice(mi), ...participants.slice(0, mi)] : participants;
  const n = ordered.length;

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[520px]">
      {/* Felt - inner ring tinted with the current active color so it reads at a glance. */}
      <div
        aria-hidden
        className="absolute inset-0 rounded-full shadow-lg"
        style={{
          backgroundImage:
            'linear-gradient(145deg, #a8754a, #6b4426 45%, #8a5a34 70%, #4a2d17), repeating-linear-gradient(80deg, rgba(0,0,0,0.08) 0 3px, rgba(0,0,0,0) 3px 7px)',
          backgroundBlendMode: 'multiply',
        }}
      />
      <div
        className="absolute inset-[14px] rounded-full border border-black/30 transition-shadow duration-300"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 45%, color-mix(in oklab, var(--color-lc-table), white 14%) 0%, var(--color-lc-table) 55%, color-mix(in oklab, var(--color-lc-table), black 40%) 100%)',
          boxShadow: accent
            ? `inset 0 0 0 4px color-mix(in oklab, ${accent}, transparent 45%), inset 0 6px 24px rgba(0,0,0,0.45)`
            : 'inset 0 6px 24px rgba(0,0,0,0.45)',
        }}
      />

      {/* Direction-of-play arrow (behind the piles) */}
      {n > 1 && <DirectionArrow direction={direction} />}

      {/* Center piles */}
      <div className="absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2">{children}</div>

      {/* Seats around the ring */}
      {ordered.map((s, k) => {
        const offline = !s.isBot && s.status === 'active' && presence[s.id]?.online === false;
        const lastSeen = presence[s.id]?.lastSeen;
        const { left, top } = seatPos(k, n);
        return (
          <div key={s.id} className="absolute z-30 -translate-x-1/2 -translate-y-1/2" style={{ left, top }}>
            {callout && callout.seatId === s.id && (
              <SeatCallout key={callout.seq} text={callout.text} />
            )}
            <SeatChip seat={s} isMe={s.id === myId} offline={offline} lastSeen={lastSeen} />
          </div>
        );
      })}
    </div>
  );
}

/** Brief action label that pops above a seat, then fades itself out (~1.3s CSS animation, ending
 *  hidden via fill-forwards). Remounted per action via a `key` on the seq, so each new move
 *  re-triggers it. */
function SeatCallout({ text }: { text: string }) {
  return (
    <div className="absolute -top-7 left-1/2 z-40 -translate-x-1/2 animate-callout whitespace-nowrap rounded-full bg-lc-ink px-2 py-0.5 text-[11px] font-bold text-white shadow-lg motion-reduce:animate-none">
      {text}
    </div>
  );
}

interface SeatChipProps {
  seat: SeatRow;
  isMe: boolean;
  offline: boolean;
  lastSeen: number | undefined;
}

/** Offline seat's reconnect countdown. Owns the 500ms clock so only this label re-renders. */
function ReconnectCountdown({ lastSeen }: { lastSeen: number | undefined }) {
  const t = useT();
  const serverNow = useServerNow();
  const left = lastSeen
    ? Math.max(0, TIMING.reconnectSeconds - Math.floor((serverNow - lastSeen) / 1000)) : null;
  return (
    <div className="text-[10px] font-semibold text-lc-red">
      {t.game.offline(left)}
    </div>
  );
}

const FAN_MAX = 5;

/** Up to FAN_MAX shrunken card backs, overlapping and fanned -10..10 deg; the exact count stays in the text. */
function CardFan({ count }: { count: number }) {
  const shown = Math.min(count, FAN_MAX);
  if (shown === 0) return null;
  return (
    <div aria-hidden className="mb-1 flex h-8 items-end justify-center">
      {Array.from({ length: shown }, (_, i) => {
        const angle = shown === 1 ? 0 : -10 + (20 * i) / (shown - 1);
        return (
          <div key={i} className="-ml-4 h-8 w-5 first:ml-0" style={{ transform: `rotate(${angle}deg)`, transformOrigin: '50% 100%' }}>
            <CardBack small className="origin-top-left scale-50" />
          </div>
        );
      })}
    </div>
  );
}

function SeatChip({ seat, isMe, offline, lastSeen }: SeatChipProps) {
  const t = useT();
  const out = seat.status === 'out';
  return (
    <div
      role="group"
      aria-label={`${seat.name}${isMe ? ` ${t.game.you}` : ''}`}
      aria-current={seat.turn ? 'true' : undefined}
      className={cn(
        'relative w-[92px] rounded-lg border bg-card/95 px-2 py-1.5 text-center shadow-md backdrop-blur-sm',
        seat.turn && 'border-lc-yellow turn-glow',
        !out && seat.status === 'active' && seat.handCount === 1 && 'ring-2 ring-lc-red animate-pulse motion-reduce:animate-none',
        (offline || out) && 'opacity-60',
      )}
    >
      {!isMe && !out && <CardFan count={seat.handCount} />}
      <div className="truncate text-xs font-semibold">
        {seat.name}{seat.isBot ? ' 🤖' : ''}{isMe ? ` ${t.game.you}` : ''}
      </div>
      <div className="text-[11px] text-muted-foreground">
        {out ? <span className="font-bold text-destructive">{t.game.audience}</span> : t.game.cardsCount(seat.handCount)}
        {!out && seat.status === 'active' && seat.handCount === 1 && ` • ${t.game.oneLeft}`}
      </div>
      {offline && <ReconnectCountdown lastSeen={lastSeen} />}
      {seat.turn && !out && <span className="sr-only">{isMe ? t.game.yourTurn : t.game.waitingFor(seat.name)}</span>}
    </div>
  );
}

// Arc radius (in the 0-100 viewBox) for the direction ring: between the piles and seats.
const ARC_RADIUS = 34;

/** Sample points along the ring from startDeg to endDeg (clockwise, increasing
 *  angle measured from the bottom) into an SVG path string. */
function arcPath(startDeg: number, endDeg: number, steps = 48): string {
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = ((startDeg + (endDeg - startDeg) * (i / steps)) * Math.PI) / 180;
    const x = 50 - ARC_RADIUS * Math.sin(t);
    const y = 50 + ARC_RADIUS * Math.cos(t);
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  return pts.join(' ');
}

/** A near-full ring with an arrowhead showing the flow of play. Drawn clockwise;
 *  mirrored to counter-clockwise when direction === -1. Gap sits at the bottom,
 *  under the "You" seat. */
function DirectionArrow({ direction }: { direction: number }) {
  const start = 38;
  const end = 322;

  // Arrowhead geometry at the leading (clockwise) end, measured along the tangent.
  const ARROW_TIP = 5;        // tip extends this far past the arc end
  const ARROW_BACK = 3;       // base sits this far behind the arc end
  const ARROW_HALF = 4;       // half-width of the base
  const STROKE_WIDTH = 2.2;

  const te = (end * Math.PI) / 180;
  const ex = 50 - ARC_RADIUS * Math.sin(te);
  const ey = 50 + ARC_RADIUS * Math.cos(te);
  const ux = -Math.cos(te);   // clockwise tangent unit vector (sin/cos are already normalized)
  const uy = -Math.sin(te);
  const nx = -uy;
  const ny = ux;
  const tip = `${(ex + ux * ARROW_TIP).toFixed(2)},${(ey + uy * ARROW_TIP).toFixed(2)}`;
  const b1 = `${(ex - ux * ARROW_BACK + nx * ARROW_HALF).toFixed(2)},${(ey - uy * ARROW_BACK + ny * ARROW_HALF).toFixed(2)}`;
  const b2 = `${(ex - ux * ARROW_BACK - nx * ARROW_HALF).toFixed(2)},${(ey - uy * ARROW_BACK - ny * ARROW_HALF).toFixed(2)}`;

  // End the line at the back of the arrowhead (plus the round-cap radius) so the
  // semi-transparent stroke meets the head cleanly instead of showing through it.
  const lineSetback = ARROW_BACK + STROKE_WIDTH / 2;
  const lineEndDeg = end - (lineSetback / ARC_RADIUS) * (180 / Math.PI);
  const d = arcPath(start, lineEndDeg);

  return (
    <svg
      viewBox="0 0 100 100"
      className="pointer-events-none absolute inset-0 z-10 h-full w-full"
      style={{ transform: direction === -1 ? 'scaleX(-1)' : undefined }}
      aria-hidden
    >
      <path
        d={d}
        fill="none"
        stroke="var(--color-lc-yellow)"
        strokeOpacity={0.5}
        strokeWidth={STROKE_WIDTH}
        strokeLinecap="round"
      />
      <polygon points={`${tip} ${b1} ${b2}`} fill="var(--color-lc-yellow)" fillOpacity={0.7} />
    </svg>
  );
}
