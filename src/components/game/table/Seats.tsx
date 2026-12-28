import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TIMING } from '@/lib/constants';
import { useT } from '@/lib/i18n/context';
import { useServerNow } from '../source/useServerNow';
import { TurnClock } from './TurnTimer';
import { PlayerAvatar } from '../PlayerAvatar';
import { PlayerBadge } from '@/components/achievements/PlayerBadge';
import { onEllipse, seatAngle, seatParams } from './logic/table-shape';
import { useTableShape } from './Stage';
import { SeatDrawReveal } from './SeatDrawReveal';
import type { DrawReveal } from './logic/draw-reveal';
import type { SeatRow, PresenceInfo } from '@/lib/hooks/useRoom';

interface SeatsProps {
  seats: SeatRow[];                       // all seats, sorted by seatIndex
  myId: string;
  presence: Record<string, PresenceInfo>;
  deadline: number | null;                // pub.turnDeadline while the phase is actionable, else null
  /** The game is running: the seat on turn wears the turn clock. */
  clockOn: boolean;
  callout?: { seatId: string; text: string; seq: number } | null;
  /** Penalty draws to show face up over the drawer's seat. */
  drawReveals?: readonly DrawReveal[];
  /** During a duel, the two duelists: every other seat dims. */
  spotlight?: readonly string[];
}

const FAN_MAX = 7;
const RING_MS = 900;
const HIT_MIN = 2;
const SEAT_INSET_COMPACT = 34;

/** Opponents in play order, starting after me; a spectator sees every participant in seat order. */
export function opponentOrder(seats: SeatRow[], myId: string): SeatRow[] {
  const participants = seats.filter((s) => !s.isAudience);
  const mi = participants.findIndex((s) => s.id === myId);
  return mi >= 0 ? [...participants.slice(mi + 1), ...participants.slice(0, mi)] : participants;
}

/** Opponents seated on the table's rim, which is the turn ring; render inside the (relative) felt box. */
export function Seats({ seats, myId, presence, deadline, clockOn, callout, drawReveals = [], spotlight }: SeatsProps) {
  const ordered = opponentOrder(seats, myId);
  const rings = useHitRings(ordered);
  const shape = useTableShape();
  if (!shape) return null;
  const params = seatParams(ordered.length);
  // Wide: avatars ride the middle of the rim. Phones: side seats move inside it so their names stay on
  // screen; the pull fades out toward the top, where seats have room and the tray sits just below.
  const offsetAt = (deg: number): number =>
    shape.compact ? -SEAT_INSET_COMPACT * Math.abs(Math.cos((deg * Math.PI) / 180)) : shape.e.band / 2;
  return (
    <>
      {ordered.map((s, k) => {
        const deg = seatAngle(params[k], shape.compact);
        const pos = onEllipse(shape.e, deg, offsetAt(deg));
        const offline = !s.isBot && s.status === 'active' && presence[s.id]?.online === false;
        const ring = rings.find((r) => r.id === s.id);
        const reveal = drawReveals.find((r) => r.playerId === s.id);
        return (
          <div
            key={s.id}
            data-dimmed={spotlight && !spotlight.includes(s.id) ? 'true' : undefined}
            className={cn('absolute -translate-x-1/2 -translate-y-1/2 transition-opacity duration-300', reveal ? 'z-40' : s.turn ? 'z-[35]' : 'z-30', spotlight && !spotlight.includes(s.id) && 'opacity-40')}
            style={{ left: pos.x, top: pos.y }}
          >
            {callout && callout.seatId === s.id && <SeatCallout key={callout.seq} text={callout.text} />}
            {reveal && <SeatDrawReveal key={reveal.seq} reveal={reveal} seat={pos} shape={shape} />}
            {ring && (
              <span
                key={ring.key}
                aria-hidden
                className="seat-ring pointer-events-none absolute left-1/2 top-0 h-[50px] w-[50px] -translate-x-1/2 rounded-full border-[3px] border-dashed border-[var(--frame2)] sm:h-16 sm:w-16"
              />
            )}
            <SeatAvatar seat={s} offline={offline} lastSeen={presence[s.id]?.lastSeen} deadline={s.turn ? deadline : null} clockOn={clockOn} />
          </div>
        );
      })}
    </>
  );
}

/** Seats whose hand grew by HIT_MIN+ in one update get a ring for RING_MS (none under reduced motion). */
function useHitRings(ordered: SeatRow[]): { id: string; key: number }[] {
  const prev = useRef<Record<string, number>>({});
  const counter = useRef(0);
  const [rings, setRings] = useState<{ id: string; key: number }[]>([]);
  const signature = ordered.map((s) => `${s.id}:${s.handCount}`).join('|');
  useEffect(() => {
    const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hit = ordered.filter((s) => s.id in prev.current && s.handCount - prev.current[s.id] >= HIT_MIN);
    prev.current = Object.fromEntries(ordered.map((s) => [s.id, s.handCount]));
    if (reduced || hit.length === 0) return;
    const added = hit.map((s) => ({ id: s.id, key: ++counter.current }));
    setRings((cur) => [...cur.filter((r) => !added.some((a) => a.id === r.id)), ...added]);
    setTimeout(() => setRings((cur) => cur.filter((r) => !added.some((a) => a.key === r.key))), RING_MS);
    // `signature` is the digest of `ordered` ids and counts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
  return rings;
}

/** Screen-reader only: the newest action of this seat (the card flight shows it visually). */
function SeatCallout({ text }: { text: string }) {
  return <span role="status" className="sr-only">{text}</span>;
}

/** Trouble with a seat (offline, knocked out): a light label, readable on any felt or scenery. */
function SeatLabel({ children }: { children: ReactNode }) {
  return <div className="mt-1 whitespace-nowrap rounded-full border border-lc-red bg-lc-ivory px-1.5 text-[11px] font-bold leading-4 text-[#8c1f26]">{children}</div>;
}

/** Offline reconnect countdown. Owns the 500ms clock so only this label re-renders. */
function ReconnectCountdown({ lastSeen }: { lastSeen: number | undefined }) {
  const t = useT();
  const serverNow = useServerNow();
  const left = lastSeen
    ? Math.max(0, TIMING.reconnectSeconds - Math.floor((serverNow - lastSeen) / 1000)) : null;
  return <SeatLabel>{t.game.offline(left)}</SeatLabel>;
}

/** Up to FAN_MAX striped backs fanned wide behind the avatar, so a hand's size reads at a glance. */
function CardFan({ count }: { count: number }) {
  const shown = Math.min(count, FAN_MAX);
  return (
    <div aria-hidden className="absolute left-1/2 top-[25px] h-0 w-0 sm:top-8">
      {Array.from({ length: shown }, (_, i) => (
        <i
          key={i}
          className="absolute -left-[14px] -top-[44px] h-[42px] w-[28px] rounded-[5px] border-2 border-lc-ivory sm:-left-[19px] sm:-top-[56px] sm:h-[54px] sm:w-[38px]"
          style={{
            background: 'repeating-linear-gradient(45deg, transparent 0 3px, rgba(255,255,255,.18) 3px 4px), var(--card-back, var(--frame))',
            boxShadow: 'var(--paper-lift)',
            transform: `rotate(${(i - (shown - 1) / 2) * 14}deg)`,
            transformOrigin: '50% 135%',
          }}
        />
      ))}
    </div>
  );
}

interface SeatAvatarProps {
  seat: SeatRow;
  offline: boolean;
  lastSeen: number | undefined;
  deadline: number | null;
  clockOn: boolean;
}

function SeatAvatar({ seat, offline, lastSeen, deadline, clockOn }: SeatAvatarProps) {
  const t = useT();
  const out = seat.status === 'out';
  const lastCard = !out && seat.status === 'active' && seat.handCount === 1;
  const onTurn = seat.turn && !out;
  return (
    <div
      role="group"
      aria-label={`${seat.name}${seat.isBot ? ' Bot' : ''}`}
      aria-current={seat.turn ? 'true' : undefined}
      data-turn={onTurn ? 'true' : undefined}
      className={cn(
        'relative flex flex-col items-center text-center transition-transform duration-300',
        onTurn && 'scale-110 sm:scale-[1.15]',
      )}
    >
      {/* Spotlight behind the seat holding the turn, so it reads from across the table. */}
      {onTurn && (
        <span
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-[25px] -z-10 h-32 w-32 -translate-x-1/2 -translate-y-1/2 rounded-full sm:top-8 sm:h-40 sm:w-40"
          style={{ background: 'radial-gradient(circle, color-mix(in oklab, var(--frame2), transparent 25%) 0%, transparent 68%)' }}
        />
      )}
      {!out && <div className={cn(offline && 'opacity-60')}><CardFan count={seat.handCount} /></div>}
      <div
        data-seat-id={seat.id}
        className={cn(
          (offline || out) && 'opacity-60',
          'relative grid h-[50px] w-[50px] place-items-center rounded-full border-4 border-[var(--frame2)] bg-lc-ivory shadow-[0_8px_14px_-6px_rgba(0,0,0,.5)] sm:h-16 sm:w-16',
          onTurn && 'my-turn-ring border-lc-ivory shadow-[0_0_0_3px_var(--frame2),0_0_22px_var(--frame2)]',
        )}
      >
        <PlayerAvatar id={seat.id} name={seat.name} photoUrl={seat.photoUrl} className="h-full w-full" />
        {onTurn && clockOn && <TurnClock deadline={deadline} />}
        {seat.badge && <PlayerBadge id={seat.badge} className="absolute -bottom-1 -left-1.5 h-[22px] w-[22px] shadow-[0_0_0_2px_var(--color-lc-ivory)]" />}
        {!out && (
          <span
            className={cn(
              'absolute -bottom-1 -right-1.5 min-w-[22px] rounded-full bg-lc-ink px-1.5 text-[12px] font-bold leading-[22px] text-lc-ivory shadow-[0_0_0_2px_var(--color-lc-ivory)]',
              lastCard && 'seat-pop bg-lc-red',
            )}
            aria-label={t.game.cardsCount(seat.handCount)}
          >
            {seat.handCount}
          </span>
        )}
      </div>
      <div
        className={cn(
          'mt-2 flex max-w-[96px] items-center gap-1 rounded px-2 py-px text-xs font-semibold text-lc-ink',
          onTurn ? 'bg-[var(--frame2)] font-bold' : 'bg-lc-ivory',
        )}
        style={{ boxShadow: 'var(--paper-lift)' }}
      >
        <span className="truncate">{seat.name}</span>
        {seat.isBot && <em className="rounded-[3px] bg-lc-ink px-1 text-[9px] font-bold not-italic tracking-[.08em] text-lc-ivory">BOT</em>}
      </div>
      {out && <SeatLabel>{t.game.outTag}</SeatLabel>}
      {offline && <ReconnectCountdown lastSeen={lastSeen} />}
      {onTurn && (
        <span aria-hidden className="draw-tag mt-1 inline-flex items-center gap-0.5 whitespace-nowrap rounded-full bg-lc-ink py-px pl-1 pr-2 text-[10px] font-extrabold uppercase tracking-wider text-[var(--frame2)] shadow-[var(--paper-lift)]">
          <ChevronUp className="h-3 w-3" strokeWidth={3} />{t.game.turnTag}
        </span>
      )}
      {onTurn && <span className="sr-only">{t.game.waitingFor(seat.name)}</span>}
    </div>
  );
}
