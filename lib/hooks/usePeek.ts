import { useCallback } from 'react';
import { useRoomConnection, useConnectionValue } from '../realtime/useRoomConnection';
import type { Peek } from '@last-card/protocol';

export type { Peek };

/** The eye-reveal result lives on the shared connection until the player dismisses it. */
export function usePeek(roomId: string | null) {
  const conn = useRoomConnection(roomId);
  const peek = useConnectionValue<Peek | null>(conn, (c) => c.peek, null);
  const dismiss = useCallback(() => { conn?.clearPeek(); }, [conn]);
  return { peek, dismiss };
}
