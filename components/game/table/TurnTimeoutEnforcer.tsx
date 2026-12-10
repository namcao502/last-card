import { useEffect, useRef } from 'react';
import { useServerNow } from '../source/useServerNow';
import { useGameSource } from '../source/GameSource';
import { TIMING } from '@/lib/constants';
import type { RoomMeta } from '@/lib/hooks/useRoom';
import { ACTIONABLE_PHASES } from './helpers';

interface TurnTimeoutEnforcerProps {
  myId: string;
  turnId: string | null | undefined;
  turnDeadline: number | null | undefined;
  phase: RoomMeta['phase'];
  paused: boolean;
  turnOnline: boolean;
}

/** Turn-timer enforcement: once the deadline passes and the player on turn is ONLINE, any
 *  connected client asks the server to force the safe default (idempotent). The active player's
 *  own client fires immediately; others back it up after TIMING.timeoutBackupMs. Offline players
 *  are handled server-side. Renders nothing; owns the 500ms clock so the table does not re-render. */
export function TurnTimeoutEnforcer({ myId, turnId, turnDeadline, phase, paused, turnOnline }: TurnTimeoutEnforcerProps): null {
  const { forceTimeout } = useGameSource();
  const serverNow = useServerNow();
  const firedRef = useRef('');
  useEffect(() => {
    if (!turnDeadline || !turnId || paused) return;
    if (!ACTIONABLE_PHASES.includes(phase)) return;
    if (!turnOnline) return;
    const key = `${turnId}:${turnDeadline}`;
    const isMe = turnId === myId;
    if (serverNow >= turnDeadline + (isMe ? 0 : TIMING.timeoutBackupMs) && firedRef.current !== key) {
      firedRef.current = key;
      forceTimeout().catch(() => {});
    }
  }, [serverNow, turnDeadline, turnId, phase, paused, turnOnline, myId, forceTimeout]);
  return null;
}
