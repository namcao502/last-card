import { useRoomConnection, useConnectionValue } from '../realtime/useRoomConnection';
import type { ConnectionStatus } from '../realtime/client';
import type { PresenceInfo, RoomMeta, SeatRow, PublicState } from '@last-card/protocol';

export type { PresenceInfo, RoomMeta, SeatRow, PublicState };

const NO_SEATS: SeatRow[] = [];
const NO_PRESENCE: Record<string, PresenceInfo> = {};

export function useRoom(roomId: string | null) {
  const conn = useRoomConnection(roomId);
  const state = useConnectionValue(conn, (c) => c.state, null);
  const status = useConnectionValue<ConnectionStatus | null>(conn, (c) => c.status, null);
  const clockOffsetMs = useConnectionValue(conn, (c) => c.clockOffsetMs, 0);
  return {
    clockOffsetMs,
    meta: state?.meta ?? null,
    seats: state?.seats ?? NO_SEATS,
    pub: state?.pub ?? null,
    presence: state?.presence ?? NO_PRESENCE,
    /** True once the server closed the room (4004). */
    deleted: status === 'deleted',
  };
}
