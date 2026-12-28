import {
  createGame, applyMove, mergeConfig, isMoveLegal, redactFor, topCard, activeId, botChooseMove,
  type GameState, type Move,
} from '@last-card/engine';
import type { RoomMeta, SeatRow, PublicState } from '@/lib/hooks/useRoom';
import type { HandState } from '@/lib/hooks/useHand';
import type { Peek } from '@/lib/hooks/usePeek';
import { ServerError } from '@/lib/server-errors';

export const PRACTICE_ME = 'you';
/** Same slice length the server projects, so the History panel looks identical. */
const PROJECTED_LOG = 40;
const ACTIONABLE_PHASES = ['playing', 'duel', 'bombResponse', 'targetResponse'];

export function startPractice(botCount: number, myName: string, seed: string, colors = 4): GameState {
  const bots = Array.from({ length: botCount }, (_, i) => ({ id: `bot-${i + 1}`, name: `Bot ${i + 1}`, isBot: true }));
  return createGame([{ id: PRACTICE_ME, name: myName, isBot: false }, ...bots], mergeConfig({ colors }), seed);
}

/** Validates with the engine, applies, and returns the Eye peek (if any). Throws a ServerError (code + reason) when illegal. */
export function applyPracticeMove(state: GameState, move: Move): { state: GameState; peek: Peek | null } {
  const legal = isMoveLegal(state, move);
  if (!legal.ok) throw new ServerError(legal.reason, legal.code, legal.details);
  let eyeTarget: string | null = null;
  if (move.type === 'play') {
    const me = state.players.find((p) => p.id === move.playerId)!;
    const lead = move.cardIds.map((id) => me.hand.find((c) => c.id === id)).find(Boolean);
    // Direct Eye, or a recycle copying an Eye on top (mirrors the Worker's submitMove (worker/src/game.ts)).
    const revealsHand = lead?.kind === 'eye' || (lead?.kind === 'recycle' && topCard(state).kind === 'eye');
    eyeTarget = revealsHand ? (move.targetId ?? null) : null;
  }
  const next = applyMove(state, move);
  const target = eyeTarget ? next.players.find((p) => p.id === eyeTarget) : undefined;
  return { state: next, peek: target ? { targetId: target.id, cards: target.hand } : null };
}

/** The engine bot's pick, or a draw when that pick is illegal (it can omit a recycle's color). */
export function safeBotMove(state: GameState, botId: string): Move {
  const move = botChooseMove(state, botId);
  return isMoveLegal(state, move).ok ? move : { type: 'draw', playerId: botId };
}

export function nextBotMove(state: GameState): Move | null {
  if (!ACTIONABLE_PHASES.includes(state.phase)) return null;
  const id = activeId(state);
  const player = state.players.find((p) => p.id === id);
  return player && player.isBot ? safeBotMove(state, player.id) : null;
}

/** True when it is my turn to act (the only time practice runs a turn clock). */
export function isMyActionableTurn(state: GameState): boolean {
  return ACTIONABLE_PHASES.includes(state.phase) && activeId(state) === PRACTICE_ME;
}

/** The forced draw when my turn clock runs out (mirrors the server's timeoutStep), or null. */
export function practiceTimeoutMove(state: GameState): Move | null {
  if (!isMyActionableTurn(state)) return null;
  const move: Move = { type: 'draw', playerId: PRACTICE_ME };
  return isMoveLegal(state, move).ok ? move : null;
}

export function toView(state: GameState, myPhotoUrl?: string, turnDeadline: number | null = null): { meta: RoomMeta; seats: SeatRow[]; pub: PublicState; hand: HandState } {
  const v = redactFor(state, null);
  // Same fields as the server's public node, plus phase/pendingUntil/recycleCopies the table reads.
  const pub: PublicState = { ...v, log: v.log.slice(-PROJECTED_LOG), turnDeadline };
  const current = activeId(state);
  const seats: SeatRow[] = state.players.map((p, i) => ({
    id: p.id, name: p.name, isBot: p.isBot, seatIndex: i, connected: true,
    handCount: p.hand.length, status: p.status, turn: current === p.id,
    ...(p.id === PRACTICE_ME && myPhotoUrl ? { photoUrl: myPhotoUrl } : {}),
  }));
  const me = state.players.find((p) => p.id === PRACTICE_ME)!;
  const meta: RoomMeta = {
    code: 'PRACTICE', hostId: PRACTICE_ME, phase: state.phase, maxPlayers: state.players.length,
    config: state.config, paused: false, isPublic: false, lateJoin: false,
  };
  const drawn = state.drawnPlayable;
  return {
    meta, seats, pub,
    hand: { cards: me.hand, drawnPlayableCardId: drawn && drawn.playerId === PRACTICE_ME ? drawn.cardId : null },
  };
}
