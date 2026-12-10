import { useRoomConnection } from '../realtime/useRoomConnection';

/** Presence is the open socket itself: holding the room connection is what marks us online. */
export function usePresence(roomId: string | null): void {
  useRoomConnection(roomId);
}
