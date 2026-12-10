import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import type { Move } from '@last-card/engine';
import { onValue, ref } from 'firebase/database';
import { rtdb } from '@/lib/firebase/db';
import { useRoom } from '@/lib/hooks/useRoom';
import { useHand } from '@/lib/hooks/useHand';
import { usePeek } from '@/lib/hooks/usePeek';
import { usePresence } from '@/lib/hooks/usePresence';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n/context';
import { callSubmitMove, callForceTimeout, callPauseGame, callResumeGame, callReturnToLobby } from '@/lib/functions';
import { GameSourceContext, type GameSourceValue } from './GameSource';

/** Firebase-backed game source: reads RTDB hooks and forwards actions to the callables. */
export function OnlineGameSource({ roomId, children }: { roomId: string; children: ReactNode }) {
  const { meta, seats, pub, presence } = useRoom(roomId);
  const hand = useHand(roomId);
  const { peek, dismiss } = usePeek(roomId);
  const { user, nickname } = useAuth();
  usePresence(roomId);
  const t = useT();
  const navigate = useNavigate();
  const myId = user?.uid ?? '';
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  useEffect(() => {
    const u = onValue(ref(rtdb, '.info/serverTimeOffset'), (s) => setClockOffsetMs(Number(s.val()) || 0));
    return () => u();
  }, []);

  // Stable identities so GameTable effects depending on them do not restart on unrelated updates.
  const submitMove = useCallback(async (move: Move) => { await callSubmitMove({ roomId, move }); }, [roomId]);
  const forceTimeout = useCallback(async () => { await callForceTimeout({ roomId }); }, [roomId]);
  const setPaused = useCallback(async (pause: boolean) => {
    await (pause ? callPauseGame : callResumeGame)({ roomId });
  }, [roomId]);

  const value = useMemo<GameSourceValue>(() => ({
    mode: 'online',
    roomId,
    myId,
    myName: nickname,
    meta,
    seats,
    pub,
    presence,
    clockOffsetMs,
    hand,
    peek,
    dismissPeek: dismiss,
    submitMove,
    forceTimeout,
    setPaused,
    roundEnd: {
      primaryLabel: t.roundEnd.backToLobby,
      onPrimary: async () => { await callReturnToLobby({ roomId }); },
      onHome: () => navigate('/'),
    },
    // dismiss is recreated each render by usePeek; peek identity covers its behaviour
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [roomId, myId, nickname, meta, seats, pub, presence, clockOffsetMs, hand, peek, t, navigate, submitMove, forceTimeout, setPaused]);

  return <GameSourceContext.Provider value={value}>{children}</GameSourceContext.Provider>;
}
