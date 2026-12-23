import { createContext, useContext } from 'react';
import type { Move } from '@last-card/engine';
import type { UnlockedMessage } from '@last-card/protocol';
import type { RoomMeta, SeatRow, PublicState, PresenceInfo } from '@/lib/hooks/useRoom';
import type { HandState } from '@/lib/hooks/useHand';
import type { Peek } from '@/lib/hooks/usePeek';

export type GameMode = 'online' | 'practice';

export interface GameSourceValue {
  mode: GameMode;
  roomId: string;
  myId: string;
  myName: string;
  meta: RoomMeta | null;
  seats: SeatRow[];
  pub: PublicState | null;
  presence: Record<string, PresenceInfo>;
  /** Server-vs-client clock skew in ms (0 in practice). */
  clockOffsetMs: number;
  hand: HandState;
  peek: Peek | null;
  dismissPeek: () => void;
  /** Rejects with Error(message) when the move is illegal. */
  submitMove: (move: Move) => Promise<void>;
  /** Practice: no-op. */
  forceTimeout: () => Promise<void>;
  /** Listen for achievements unlocked during the game; returns the unsubscribe. null in practice. */
  onUnlocked: ((listener: (msg: UnlockedMessage) => void) => () => void) | null;
  /** null = no pause control. */
  setPaused: ((paused: boolean) => Promise<void>) | null;
  roundEnd: {
    primaryLabel: string; onPrimary: () => Promise<void>; onHome: () => void;
    /** Online host only: deal a new game straight from the results screen (the primary becomes secondary). */
    newGame?: () => Promise<void>;
  };
}

export const GameSourceContext = createContext<GameSourceValue | null>(null);

export function useGameSource(): GameSourceValue {
  const value = useContext(GameSourceContext);
  if (!value) throw new Error('useGameSource must be used inside a GameSource provider');
  return value;
}
