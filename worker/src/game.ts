// Game actions and turn driving (bots, timeouts, offline grace).
import {
  activeId, applyMove, botChooseMove, createGame, endOnTime, forfeit, isMoveLegal, parseMove, redactFor, skipTurn, topCard,
  type GameState, type Move,
} from '@last-card/engine';
import type { Peek, PublicState, WorkerErrorCode } from '@last-card/protocol';
import { ActionError } from './action-error';
import type { GameClock, RoomStore } from './room-store';

export const ACTIONABLE: ReadonlySet<string> = new Set(['playing', 'duel', 'bombResponse', 'targetResponse']);
/** A player has this long to act before the safe default (draw) is applied for them. */
export const TURN_MS = 30_000;
export const BOT_DELAY_MS = 900;
/** Grace for a brief blip before an offline player on turn is skipped. */
export const OFFLINE_GRACE_MS = 2_000;
/** Offline this long: forfeited to the audience instead of skipped. */
export const DISCONNECT_MS = 30_000;
/** History entries sent to clients; the full log stays in the stored game. */
const PROJECTED_LOG = 40;

/** When the running game ends on time, or null: no limit, paused, or not in play. */
export function gameEndsAt(store: RoomStore): number | null {
  const clock = store.gameClock();
  return clock && 'endsAt' in clock && ACTIONABLE.has(store.game()?.phase ?? '') ? clock.endsAt : null;
}

/** The redacted public view (no players / hands) plus the deadlines and `rev` (eventSeq). */
export function publicState(game: GameState, turnDeadline: number | null, endsAt: number | null = null): PublicState {
  const v = redactFor(game, null);
  return {
    phase: v.phase, discardTop: v.discardTop, recycleCopies: v.recycleCopies, currentColor: v.currentColor,
    colorLocked: v.colorLocked, turnId: v.turnId, direction: v.direction, pending: v.pending, pendingUntil: v.pendingUntil,
    duel: v.duel, bombResponse: v.bombResponse, targetResponse: v.targetResponse, goAgain: v.goAgain, drawnPlayable: v.drawnPlayable, drawCount: v.drawCount,
    cardsLeft: v.cardsLeft, passesLeft: v.passesLeft,
    winnerId: v.winnerId, log: v.log.slice(-PROJECTED_LOG), turnDeadline, gameEndsAt: endsAt, rev: game.eventSeq,
  };
}

function hostMeta(store: RoomStore, uid: string, denied: string, deniedCode: WorkerErrorCode) {
  const meta = store.meta();
  if (!meta) throw new ActionError('Room not found', 'roomNotFound');
  if (meta.hostId !== uid) throw new ActionError(denied, deniedCode);
  return meta;
}

/** Deal the non-audience seats in seat order with a secret seed (a guessable one reveals the deck). */
export function startGame(store: RoomStore, uid: string, seed: string, now: number): void {
  const meta = hostMeta(store, uid, 'Only the host may start', 'onlyHostStart');
  if (meta.phase !== 'lobby') throw new ActionError('Game already started', 'gameAlreadyStarted');
  const ordered = Object.entries(store.seats())
    .map(([id, s]) => ({ id, ...s }))
    .filter((s) => !s.isAudience)
    .sort((a, b) => a.seatIndex - b.seatIndex);
  if (ordered.length < 2) throw new ActionError('Need at least 2 players', 'needTwoPlayers');
  // A pause left over from a game that ended while paused must not block the new one.
  store.putMeta({ ...meta, paused: false });
  store.putGame(createGame(ordered.map((s) => ({ id: s.id, name: s.name, isBot: s.isBot })), meta.config, seed));
  const limitMs = (meta.config.timeLimitMin ?? 0) * 60_000; // missing on rooms created before the option
  store.putGameClock(limitMs > 0 ? { endsAt: now + limitMs } : undefined);
  // Like the old presence seed: an absent human gets the full reconnect grace, not an instant forfeit.
  const humans = ordered.filter((s) => !s.isBot).map((s) => [s.id, now] as const);
  store.putLastSeen({ ...store.lastSeen(), ...Object.fromEntries(humans) });
}

/** Validate and apply a client move. Returns the Eye reveal for the mover, if any. */
export function submitMove(store: RoomStore, uid: string, raw: unknown): Peek | null {
  const move = parseMove(raw);
  if (!move) throw new ActionError('Malformed move', 'malformedMove');
  if (move.playerId !== uid) throw new ActionError('You may only move for yourself', 'moveForSelfOnly');
  if (store.meta()?.paused === true) throw new ActionError('Game is paused', 'gamePaused');
  const game = store.game();
  if (!game) throw new ActionError('Move rejected', 'moveRejected');
  const legal = isMoveLegal(game, move);
  if (!legal.ok) throw new ActionError(legal.reason, legal.code, legal.details);
  let eyeTarget: string | null = null;
  if (move.type === 'play') {
    const me = game.players.find((p) => p.id === move.playerId);
    const lead = move.cardIds.map((id) => me?.hand.find((c) => c.id === id)).find(Boolean);
    // Direct Eye, or a recycle copying an Eye on top.
    const revealsHand = lead?.kind === 'eye' || (lead?.kind === 'recycle' && topCard(game).kind === 'eye');
    eyeTarget = revealsHand ? (move.targetId ?? null) : null;
  }
  store.putGame(applyMove(game, move));
  const target = eyeTarget ? store.game()?.players.find((p) => p.id === eyeTarget) : undefined;
  return target ? { targetId: target.id, cards: target.hand } : null;
}

export function pauseGame(store: RoomStore, uid: string, now: number): void {
  const meta = hostMeta(store, uid, 'Only the host may pause', 'onlyHostPause');
  if (!ACTIONABLE.has(meta.phase)) throw new ActionError('No game in progress', 'noGameInProgress');
  store.putMeta({ ...meta, paused: true });
  const clock = store.gameClock();
  if (clock && 'endsAt' in clock) store.putGameClock({ leftMs: Math.max(0, clock.endsAt - now) });
  store.markGameDirty(); // re-plan: a paused room has no deadline and no timers
}

/** False when not paused (no-op). Re-planning restamps a fresh deadline and re-arms the driver. */
export function resumeGame(store: RoomStore, uid: string, now: number): boolean {
  const meta = hostMeta(store, uid, 'Only the host may resume', 'onlyHostResume');
  if (meta.paused !== true) return false;
  store.putMeta({ ...meta, paused: false });
  const clock: GameClock | undefined = store.gameClock();
  if (clock && 'leftMs' in clock) store.putGameClock({ endsAt: now + clock.leftMs });
  store.markGameDirty();
  return true;
}

// ---- Turn driving (alarm handlers call these; each returns true when the game changed) --------

export interface TurnPlan { deadline: number | null; bot: number | null; turn: number | null; grace: number | null }

/** Timers for the current turn. `deadline` null = stamp a fresh one (after a committed action). */
export function planTurn(game: GameState | undefined, paused: boolean, actorOnline: (id: string) => boolean,
  now: number, deadline: number | null): TurnPlan {
  if (!game || paused || !ACTIONABLE.has(game.phase)) return { deadline: null, bot: null, turn: null, grace: null };
  const actor = game.players.find((p) => p.id === activeId(game));
  const at = deadline ?? now + TURN_MS;
  if (!actor) return { deadline: at, bot: null, turn: at, grace: null };
  if (actor.isBot) return { deadline: at, bot: now + BOT_DELAY_MS, turn: null, grace: null };
  return { deadline: at, bot: null, turn: at, grace: actorOnline(actor.id) ? null : now + OFFLINE_GRACE_MS };
}

/** The live, unpaused game and whoever must act, or null when nothing may be driven. */
function actorOf(store: RoomStore): { game: GameState; actor: GameState['players'][number] } | null {
  const game = store.game();
  if (!game || store.meta()?.paused === true || !ACTIONABLE.has(game.phase)) return null;
  const actor = game.players.find((p) => p.id === activeId(game));
  return actor ? { game, actor } : null;
}

function applyIfLegal(store: RoomStore, game: GameState, move: Move): boolean {
  if (!isMoveLegal(game, move).ok) return false;
  store.putGame(applyMove(game, move));
  return true;
}

/** One bot move. An illegal AI pick falls back to the safe default (draw) so a bot never freezes. */
export function botStep(store: RoomStore): boolean {
  const current = actorOf(store);
  if (!current || !current.actor.isBot) return false;
  const { game, actor } = current;
  let move = botChooseMove(game, actor.id);
  if (!isMoveLegal(game, move).ok) {
    console.warn(JSON.stringify({ event: 'bot_illegal_move', botId: actor.id, phase: game.phase }));
    move = { type: 'draw', playerId: actor.id };
  }
  return applyIfLegal(store, game, move);
}

/** The game's time limit passed (RD24): the fewest cards win. */
export function timeUpStep(store: RoomStore): boolean {
  if (gameEndsAt(store) === null) return false;
  store.applyGame(endOnTime);
  return true;
}

/** Turn deadline passed for an online human: apply the safe default (draw), as forceTimeout did. */
export function timeoutStep(store: RoomStore): boolean {
  const current = actorOf(store);
  if (!current || current.actor.isBot) return false;
  return applyIfLegal(store, current.game, { type: 'draw', playerId: current.actor.id });
}

/** Offline human on turn: skipped (no draw) within DISCONNECT_MS, then forfeited to the audience. */
export function offlineStep(store: RoomStore, now: number): boolean {
  const current = actorOf(store);
  if (!current || current.actor.isBot) return false;
  const offlineMs = now - (store.lastSeen()[current.actor.id] ?? now);
  const id = current.actor.id;
  store.putGame(offlineMs >= DISCONNECT_MS ? forfeit(current.game, id) : skipTurn(current.game));
  return true;
}
