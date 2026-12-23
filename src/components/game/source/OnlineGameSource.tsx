import { useCallback, useEffect, useMemo, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import type { Move } from '@last-card/engine';
import { toast } from 'sonner';
import type { UnlockedMessage } from '@last-card/protocol';
import { useRoom } from '@/lib/hooks/useRoom';
import { useRoomConnection } from '@/lib/realtime/useRoomConnection';
import { useHand } from '@/lib/hooks/useHand';
import { usePeek } from '@/lib/hooks/usePeek';
import { usePresence } from '@/lib/hooks/usePresence';
import { useAuth } from '@/lib/auth-context';
import { useT } from '@/lib/i18n/context';
import { callSubmitMove, callPauseGame, callResumeGame, callReturnToLobby, callStartGame } from '@/lib/realtime/actions';
import { GameSourceContext, type GameSourceValue } from './GameSource';

/** Worker-backed game source: reads the room WebSocket hooks and forwards actions over it. */
export function OnlineGameSource({ roomId, children }: { roomId: string; children: ReactNode }) {
  const { meta, seats, pub, presence, clockOffsetMs, deleted } = useRoom(roomId);
  const hand = useHand(roomId);
  const { peek, dismiss } = usePeek(roomId);
  const { user, nickname } = useAuth();
  usePresence(roomId);
  const conn = useRoomConnection(roomId);
  const onUnlocked = useMemo(
    () => (conn ? (listener: (msg: UnlockedMessage) => void) => conn.on('unlocked', listener) : null),
    [conn],
  );
  const t = useT();
  const navigate = useNavigate();
  const myId = user?.uid ?? '';
  useEffect(() => {
    if (!deleted) return;
    toast.error(t.lobby.notFound);
    navigate('/', { replace: true });
  }, [deleted, t, navigate]);

  // Stable identities so GameTable effects depending on them do not restart on unrelated updates.
  const submitMove = useCallback(async (move: Move) => { await callSubmitMove({ roomId, move }); }, [roomId]);
  // The Worker enforces the turn timer; there is nothing for a client to force.
  const forceTimeout = useCallback(() => Promise.resolve(), []);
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
    onUnlocked,
    setPaused,
    roundEnd: {
      primaryLabel: t.roundEnd.backToLobby,
      onPrimary: async () => { await callReturnToLobby({ roomId }); },
      onHome: () => navigate('/'),
      ...(meta?.hostId === myId ? {
        newGame: async () => {
          await callReturnToLobby({ roomId });
          await callStartGame({ roomId });
        },
      } : {}),
    },
    // dismiss is recreated each render by usePeek; peek identity covers its behaviour
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [roomId, myId, nickname, meta, seats, pub, presence, clockOffsetMs, hand, peek, t, navigate, submitMove, forceTimeout, onUnlocked, setPaused]);

  return <GameSourceContext.Provider value={value}>{children}</GameSourceContext.Provider>;
}
