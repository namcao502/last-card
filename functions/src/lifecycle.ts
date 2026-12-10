// Pure room-lifecycle decisions (no I/O), unit-tested without the emulator.

/** A room nobody has been online in for this long is torn down by the reaper. */
export const ROOM_IDLE_MS = 30 * 60 * 1000;

interface SeatLite { isBot?: boolean; seatIndex?: number }
interface PresenceLite { online?: boolean; lastSeen?: number }

/** The human who takes over when the host leaves: the remaining member with the lowest seat. */
export function pickNextHost(
  seats: Record<string, SeatLite>,
  members: Record<string, boolean>,
  leavingUid: string,
): string | null {
  const candidates = Object.entries(seats)
    .filter(([id, s]) => id !== leavingUid && s.isBot !== true && members[id] === true)
    .sort(([, a], [, b]) => (a.seatIndex ?? 0) - (b.seatIndex ?? 0));
  return candidates.length !== 0 ? candidates[0][0] : null;
}

/** True when the room is older than the idle window and nobody is, or recently was, online. */
export function isAbandoned(
  room: { createdAt: number | undefined; presence: Record<string, PresenceLite> | null | undefined },
  now: number,
): boolean {
  const cutoff = now - ROOM_IDLE_MS;
  if ((room.createdAt ?? 0) > cutoff) return false;
  return Object.values(room.presence ?? {}).every((p) => p.online !== true && (p.lastSeen ?? 0) <= cutoff);
}
