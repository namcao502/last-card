import type { Card, CardColor } from './cards';
import { activeId, activePlayers, cardsLeft, type GameState, type GamePhase, type PendingDraw, type PendingUntil, type DuelState, type BombResponse, type TargetResponse, type LogEntry } from './state';
import { recycleSource } from './rules';

export interface PublicPlayer {
  id: string; name: string; isBot: boolean; connected: boolean;
  status: 'active' | 'out'; handCount: number;
}
export interface PublicView {
  phase: GamePhase;
  players: PublicPlayer[];
  discardTop: Card;
  recycleCopies: Card | null;   // the card a recycle played now would copy (sees through recycles); null = none
  currentColor: CardColor;
  colorLocked: boolean;
  turnId: string;
  direction: 1 | -1;
  pending: PendingDraw | null;
  pendingUntil: PendingUntil | null;
  duel: DuelState | null;
  bombResponse: BombResponse | null;
  targetResponse: TargetResponse | null;
  goAgain: boolean;
  drawnPlayable: { playerId: string; cardId: string } | null; // owner-only: a just-drawn card you may play or keep
  drawCount: number;
  cardsLeft: number;            // what can still be drawn, reshuffle included
  passesLeft: number | null;    // nothing to draw: passes in a row until the fewest cards win; else null
  winnerId: string | null;
  log: LogEntry[];
  you: { id: string; hand: Card[] } | null;
}

export function redactFor(state: GameState, viewerId: string | null): PublicView {
  const me = viewerId ? state.players.find(p => p.id === viewerId) ?? null : null;
  const turnId = activeId(state) ?? '';
  return {
    phase: state.phase,
    players: state.players.map(p => ({
      id: p.id, name: p.name, isBot: p.isBot, connected: p.connected,
      status: p.status, handCount: p.hand.length,
    })),
    discardTop: state.discardPile[state.discardPile.length - 1],
    recycleCopies: recycleSource(state.discardPile),   // null on a lone opener: nothing to recycle
    currentColor: state.currentColor,
    colorLocked: state.colorLocked,
    turnId,
    direction: state.direction,
    pending: state.pending,
    pendingUntil: state.pendingUntil,
    duel: state.duel,
    bombResponse: state.bombResponse,
    targetResponse: state.targetResponse ?? null,
    goAgain: state.goAgain,
    drawnPlayable: me && state.drawnPlayable?.playerId === me.id ? state.drawnPlayable : null,
    drawCount: state.drawPile.length,
    cardsLeft: cardsLeft(state),
    passesLeft: cardsLeft(state) === 0 ? Math.max(0, activePlayers(state).length - (state.emptyPasses ?? 0)) : null,
    winnerId: state.winnerId,
    log: state.log,
    you: me ? { id: me.id, hand: me.hand } : null,
  };
}
