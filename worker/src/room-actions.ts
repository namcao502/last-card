// Room lifecycle actions, ported from functions/src/rooms.ts (same checks, same error messages).
import { forfeit, seatPlayer, type GameState } from '@last-card/engine';
import type { Action, ActionName } from '@last-card/protocol';
import { pickNextHost } from './lifecycle';
import type { ParticipantRecord, RoomRecord, SeatRecord } from './room-store';

const LIVE_PHASES: ReadonlySet<string> = new Set(['playing', 'duel', 'bombResponse']);
const MAX_AUDIENCE = 10; // hard cap on spectators per room (players are capped by config.maxPlayers)
const BOT_NAMES = ['Aria', 'Rex', 'Mia', 'Leo', 'Zoe', 'Max', 'Ivy', 'Sam'];

/** Rate-limit key per action: the old callable name, so RATE_LIMITS entries keep applying. */
export const ACTION_RATE_KEYS: Record<ActionName, string> = {
  join: 'joinRoom', addBot: 'addBot', removeBot: 'removeBot', becomeAudience: 'becomeAudience', leave: 'leaveRoom',
  deleteRoom: 'deleteRoom', returnToLobby: 'returnToLobby', start: 'startGame', move: 'submitMove', pause: 'pauseGame',
  resume: 'resumeGame', chat: 'chat', report: 'report', setChatMuted: 'setChatMuted',
};

/** A rejected action; the message goes back to the client as the result error. */
export class ActionError extends Error {}

/** What the actions need from the RoomDO. All writes replace whole records. */
export interface RoomHost {
  meta(): RoomRecord | undefined;
  seats(): Record<string, SeatRecord>;
  members(): Record<string, true>;
  participants(): Record<string, ParticipantRecord>;
  putMeta(meta: RoomRecord): void;
  putSeats(seats: Record<string, SeatRecord>): void;
  putMembers(members: Record<string, true>): void;
  putParticipants(participants: Record<string, ParticipantRecord>): void;
  /** Transform the stored GameState (no-op without one) and project it onto seats + meta.phase. */
  applyGame(transform: (state: GameState) => GameState): void;
  clearGame(): void;
}

/** 'deleted' asks the caller to tear the whole room down. */
export type ActionOutcome = 'changed' | 'unchanged' | 'deleted';

function requireMeta(room: RoomHost): RoomRecord {
  const meta = room.meta();
  if (!meta) throw new ActionError('Room not found');
  return meta;
}

const playerSeatCount = (seats: Record<string, SeatRecord>): number => Object.values(seats).filter((s) => !s.isAudience).length;
const audienceSeatCount = (seats: Record<string, SeatRecord>): number => Object.values(seats).filter((s) => s.isAudience).length;

/** Claim the next monotonic seat index (never reused after a leave, so bot ids never collide). */
function claimSeatIndex(room: RoomHost): number {
  const meta = requireMeta(room);
  room.putMeta({ ...meta, seatCounter: meta.seatCounter + 1 });
  return meta.seatCounter;
}

/** One "player stint": a user may be an active player at most twice (initial entry + one comeback). */
function claimPlayerEntry(room: RoomHost, uid: string): void {
  const participants = room.participants();
  const n = participants[uid]?.playerEntries ?? 0;
  if (n >= 2) throw new ActionError('Re-join limit reached');
  room.putParticipants({ ...participants, [uid]: { playerEntries: n + 1 } });
}

function join(room: RoomHost, uid: string, args: { name?: string; role?: 'player' | 'audience' }): ActionOutcome {
  const meta = requireMeta(room);
  const name = String(args.name ?? 'Player').slice(0, 20);
  const seats = room.seats();
  const existing = seats[uid];
  const seatFor = (isAudience: boolean, seatIndex: number): SeatRecord => ({
    name, isBot: false, seatIndex, isAudience, connected: true, handCount: 0, status: isAudience ? 'out' : 'active', turn: false,
  });

  if (args.role === 'audience') {
    // A spectator already in the room may re-enter; only a new one is rejected once the room is full of watchers.
    if (!existing?.isAudience && audienceSeatCount(seats) >= MAX_AUDIENCE) throw new ActionError('Spectator limit reached');
    const seatIndex = existing?.seatIndex ?? claimSeatIndex(room);
    room.putMembers({ ...room.members(), [uid]: true });
    room.putSeats({ ...room.seats(), [uid]: seatFor(true, seatIndex) });
    return 'changed';
  }

  if (existing && !existing.isAudience && existing.status === 'active') return 'unchanged'; // already in play
  if ((!existing || existing.isAudience) && playerSeatCount(seats) >= meta.maxPlayers) throw new ActionError('Room is full');
  claimPlayerEntry(room, uid);
  const seatIndex = existing?.seatIndex ?? claimSeatIndex(room);
  room.putMembers({ ...room.members(), [uid]: true });
  room.putSeats({ ...room.seats(), [uid]: seatFor(false, seatIndex) });
  // Seat metadata first; in a live game the engine then projects hand count / status / turn over it.
  if (LIVE_PHASES.has(meta.phase)) room.applyGame((s) => seatPlayer(s, { id: uid, name, isBot: false }));
  return 'changed';
}

function addBot(room: RoomHost, uid: string): ActionOutcome {
  const meta = requireMeta(room);
  if (meta.hostId !== uid) throw new ActionError('Only the host may add bots');
  if (meta.phase !== 'lobby') throw new ActionError('Game already started');
  if (playerSeatCount(room.seats()) >= meta.maxPlayers) throw new ActionError('Room is full');
  const seatIndex = claimSeatIndex(room);
  room.putSeats({
    ...room.seats(),
    [`bot_${seatIndex}`]: {
      name: `Bot ${BOT_NAMES[seatIndex % BOT_NAMES.length]}`, isBot: true, seatIndex, isAudience: false,
      connected: true, handCount: 0, status: 'active', turn: false,
    },
  });
  return 'changed';
}

function removeBot(room: RoomHost, uid: string, botId: string): ActionOutcome {
  const meta = requireMeta(room);
  if (meta.hostId !== uid) throw new ActionError('Only the host may remove bots');
  if (meta.phase !== 'lobby') throw new ActionError('Game already started');
  const { [botId]: seat, ...rest } = room.seats();
  if (!seat?.isBot) throw new ActionError('No such bot');
  room.putSeats(rest);
  return 'changed';
}

/** Stop playing but stay in the room as a spectator. */
function becomeAudience(room: RoomHost, uid: string): ActionOutcome {
  const meta = requireMeta(room);
  const seat = room.seats()[uid];
  if (!seat) throw new ActionError('You are not in this room');
  // An active player forfeits out of the live game first so the turn moves on.
  if (LIVE_PHASES.has(meta.phase) && seat.status === 'active' && !seat.isAudience) room.applyGame((s) => forfeit(s, uid));
  const current = room.seats()[uid];
  room.putSeats({ ...room.seats(), [uid]: { ...current, isAudience: true, status: 'out', turn: false } });
  return 'changed';
}

function returnToLobby(room: RoomHost, uid: string): ActionOutcome {
  const meta = requireMeta(room);
  if (meta.phase !== 'gameOver') throw new ActionError('Game is not finished');
  if (!room.members()[uid]) throw new ActionError('You are not in this room');
  const seats = Object.fromEntries(Object.entries(room.seats()).map(([id, seat]) =>
    [id, { ...seat, handCount: 0, turn: false, status: seat.isAudience ? 'out' : 'active' } satisfies SeatRecord]));
  room.putSeats(seats);
  room.putMeta({ ...meta, phase: 'lobby' });
  room.clearGame();
  return 'changed';
}

/** Host-only teardown. Idempotent: an already-deleted room is ok. */
function deleteRoom(room: RoomHost, uid: string): ActionOutcome {
  const meta = room.meta();
  if (!meta) return 'unchanged';
  if (meta.hostId !== uid) throw new ActionError('Only the host may delete the room');
  return 'deleted';
}

function leave(room: RoomHost, uid: string): ActionOutcome {
  const meta = room.meta();
  const seat = room.seats()[uid];
  const members = room.members();
  // The last human leaving would strand a bots-only ghost room: tear it down instead.
  if (!Object.keys(members).some((id) => id !== uid)) return 'deleted';
  if (meta && seat && !seat.isAudience && seat.status === 'active' && LIVE_PHASES.has(meta.phase)) {
    room.applyGame((s) => forfeit(s, uid));
  }
  const restMembers = Object.fromEntries(Object.entries(members).filter(([id]) => id !== uid));
  const restSeats = Object.fromEntries(Object.entries(room.seats()).filter(([id]) => id !== uid));
  room.putMembers(restMembers);
  room.putSeats(restSeats); // participants[uid] stays: the one-comeback cap survives a leave

  // A departed host would leave nobody able to start, pause or delete the room: hand it over.
  if (meta?.hostId === uid) {
    const nextHost = pickNextHost(restSeats, members, uid);
    const latest = room.meta();
    if (nextHost && latest) room.putMeta({ ...latest, hostId: nextHost });
  }
  return 'changed';
}

/** Run one lifecycle action for `uid`. Throws ActionError with the client-facing message. */
export function runAction(room: RoomHost, uid: string, action: Action): ActionOutcome {
  switch (action.action) {
    case 'join': return join(room, uid, action.args);
    case 'addBot': return addBot(room, uid);
    case 'removeBot': return removeBot(room, uid, action.args.botId);
    case 'becomeAudience': return becomeAudience(room, uid);
    case 'returnToLobby': return returnToLobby(room, uid);
    case 'deleteRoom': return deleteRoom(room, uid);
    case 'leave': return leave(room, uid);
    default: throw new ActionError('Not implemented');
  }
}
