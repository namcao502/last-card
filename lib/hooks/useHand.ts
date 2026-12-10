import { useMemo } from 'react';
import { useRoomConnection, useConnectionValue } from '../realtime/useRoomConnection';
import type { Card } from '@last-card/engine';
import type { HandState } from '@last-card/protocol';

export type { HandState };

const NO_CARDS: Card[] = [];

export function useHand(roomId: string | null): HandState {
  const conn = useRoomConnection(roomId);
  const state = useConnectionValue(conn, (c) => c.state, null);
  const cards = state?.hand ?? NO_CARDS;
  const drawnPlayableCardId = state?.drawnPlayableCardId ?? null;
  return useMemo(() => ({ cards, drawnPlayableCardId }), [cards, drawnPlayableCardId]);
}
