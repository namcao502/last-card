import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { TIMING } from '@/lib/constants';
import { useT } from '@/lib/i18n/context';
import { useServerNow } from '../source/useServerNow';
import { PieTimer } from './TurnTimer';
import { archSeatPos, avatarFor } from './layout';
import type { SeatRow, PresenceInfo } from '@/lib/hooks/useRoom';

interface SeatsProps {
  seats: SeatRow[];                       // all seats, sorted by seatIndex
  myId: string;
  presence: Record<string, PresenceInfo>;
  deadline: number | null;                // pub.turnDeadline while the phase is actionable, else null
  callout?: { seatId: string; text: string; seq: number } | null;
}

const FAN_MAX = 5;
const RING_MS = 900;
const HIT_MIN = 2;

/** Opponents in play order, starting after me; a spectator sees every participant in seat order. */
export function opponentOrder(seats: SeatRow[], myId: string): SeatRow[] {
  const participants = seats.filter((s) => !s.isAudience);
  const mi = participants.findIndex((s) => s.id === myId);
  return mi >= 0 ? [...participants.slice(mi + 1), ...participants.slice(0, mi)] : participants;
}

/** Opponents spread along the arch of the felt; render inside the (relative) felt box. */
export function Seats({ seats, myId, presence, deadline, callout }: SeatsProps) {
  const ordered = opponentOrder(seats, myId);
  const rings = useHitRings(ordered);
  return (
    <>
      {ordered.map((s, k) => {
        const { left, top } = archSeatPos(k, ordered.length);
        const offline = !s.isBot && s.status === 'active' && presence[s.id]?.online === false;
        const ring = rings.find((r) => r.id === s.id);
        return (
          <div key={s.id} className="absolute z-30 -translate-x-1/2 -translate-y-1/2" style={{ left: `${left}%`, top: `${top}%` }}>
            {callout && callout.seatId === s.id && <SeatCallout key={callout.seq} text={callout.text} />}
            {ring && (
              <span
                key={ring.key}
                aria-hidden
                className="seat-ring pointer-events-none absolute left-1/2 top-0 h-[50px] w-[50px] -translate-x-1/2 rounded-full border-[3px] border-[var(--frame2)] sm:h-16 sm:w-16"
              />
            )}
            <SeatAvatar seat={s} offline={offline} lastSeen={presence[s.id]?.lastSeen} deadline={s.turn ? deadline : null} />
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

/** Brief action label above a seat; remounted per action via a seq key so each move re-triggers it. */
function SeatCallout({ text }: { text: string }) {
  return (
    <div className="absolute -top-10 left-1/2 z-40 -translate-x-1/2 animate-callout whitespace-nowrap rounded-full bg-lc-ink px-2 py-0.5 text-[11px] font-bold text-white shadow-lg motion-reduce:animate-none">
      {text}
    </div>
  );
}

/** Offline reconnect countdown. Owns the 500ms clock so only this label re-renders. */
function ReconnectCountdown({ lastSeen }: { lastSeen: number | undefined }) {
  const t = useT();
  const serverNow = useServerNow();
  const left = lastSeen
    ? Math.max(0, TIMING.reconnectSeconds - Math.floor((serverNow - lastSeen) / 1000)) : null;
  return <div className="text-[10px] font-semibold text-lc-red">{t.game.offline(left)}</div>;
}

/** Up to FAN_MAX striped backs behind the avatar, rotated -12..12 deg like the mockup. */
function CardFan({ count }: { count: number }) {
  const shown = Math.min(count, FAN_MAX);
  return (
    <div aria-hidden className="absolute left-1/2 top-[25px] h-0 w-0 sm:top-8">
      {Array.from({ length: shown }, (_, i) => (
        <i
          key={i}
          className="absolute -left-[11px] -top-[38px] h-[34px] w-[22px] rounded-[5px] border-2 border-white sm:-left-[15px] sm:-top-[46px] sm:h-[42px] sm:w-[30px] sm:rounded-md"
          style={{
            background: 'repeating-linear-gradient(135deg, var(--frame) 0 5px, color-mix(in oklab, var(--frame), #000 18%) 5px 10px)',
            transform: `rotate(${(i - (shown - 1) / 2) * 12}deg)`,
            transformOrigin: '50% 120%',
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
}

function SeatAvatar({ seat, offline, lastSeen, deadline }: SeatAvatarProps) {
  const t = useT();
  const out = seat.status === 'out';
  const lastCard = !out && seat.status === 'active' && seat.handCount === 1;
  return (
    <div
      role="group"
      aria-label={`${seat.name}${seat.isBot ? ' 🤖' : ''}`}
      aria-current={seat.turn ? 'true' : undefined}
      className={cn('relative flex flex-col items-center text-center', (offline || out) && 'opacity-60')}
    >
      {!out && <CardFan count={seat.handCount} />}
      <div
        className={cn(
          'relative grid h-[50px] w-[50px] place-items-center rounded-full border-4 bg-white text-2xl shadow-[0_6px_14px_rgba(0,0,0,.35)] sm:h-16 sm:w-16 sm:text-[32px]',
          seat.turn && !out ? 'border-white shadow-[0_0_0_4px_var(--frame2),0_0_24px_var(--frame2)]' : 'border-[var(--frame2)]',
        )}
      >
        <span aria-hidden>{avatarFor(seat.id, seat.isBot)}</span>
        {seat.turn && !out && <PieTimer deadline={deadline} />}
        {!out && (
          <span
            className={cn(
              'absolute -bottom-1 -right-1.5 rounded-full border-2 border-[var(--frame2)] bg-[var(--pill)] px-1.5 text-[11px] font-black leading-tight text-[var(--ink)]',
              lastCard && 'seat-pop border-white bg-lc-red text-white',
            )}
            aria-label={t.game.cardsCount(seat.handCount)}
          >
            {seat.handCount}
          </span>
        )}
      </div>
      <div className="mt-1.5 max-w-[84px] truncate text-xs font-extrabold [text-shadow:0_1px_2px_rgba(0,0,0,.6)]">{seat.name}</div>
      {out && <div className="text-[10px] font-bold text-lc-red">{t.game.audience}</div>}
      {offline && <ReconnectCountdown lastSeen={lastSeen} />}
      {seat.turn && !out && <span className="sr-only">{t.game.waitingFor(seat.name)}</span>}
    </div>
  );
}
