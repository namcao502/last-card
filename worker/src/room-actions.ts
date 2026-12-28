// Room actions: lifecycle join, leave, start, move, pause, chat...; game and chat delegate.
import { forfeit, seatPlayer, takeOverSeat } from '@last-card/engine';
import type { AchievementId, Action, ActionName, ChatMsg, Peek } from '@last-card/protocol';
import { postChat, reportChat, setChatMuted } from './chat';
import { pauseGame, resumeGame, startGame, submitMove } from './game';
import { ActionError } from './action-error';
import { pickNextHost } from './lifecycle';
import type { RoomRecord, RoomStore, SeatRecord } from './room-store';

const LIVE_PHASES: ReadonlySet<string> = new Set(['playing', 'duel', 'bombResponse', 'targetResponse']);
const MAX_AUDIENCE = 10; // hard cap on spectators per room (players are capped by config.maxPlayers)
const BOT_NAMES = ['Aria', 'Rex', 'Mia', 'Leo', 'Zoe', 'Max', 'Ivy', 'Sam'];

/** Rate-limit key per action: the old callable name, so RATE_LIMITS entries keep applying. */
export const ACTION_RATE_KEYS: Record<ActionName, string> = {
  join: 'joinRoom', addBot: 'addBot', removeBot: 'removeBot', becomeAudience: 'becomeAudience', leave: 'leaveRoom',
  deleteRoom: 'deleteRoom', returnToLobby: 'returnToLobby', start: 'startGame', move: 'submitMove', pause: 'pauseGame',
  resume: 'resumeGame', chat: 'chat', report: 'report', setChatMuted: 'setChatMuted', updateRoomSettings: 'updateRoomSettings',
};

export { ActionError };

type RoomHost = RoomStore;

/** 'deleted' asks the caller to tear the whole room down. */
export type ActionOutcome = 'changed' | 'unchanged' | 'deleted';

function requireMeta(room: RoomHost): RoomRecord {
  const meta = room.meta();
  if (!meta) throw new ActionError('Room not found', 'roomNotFound');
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
  if (n >= 2) throw new ActionError('Re-join limit reached', 'rejoinLimit');
  room.putParticipants({ ...participants, [uid]: { playerEntries: n + 1 } });
}

function join(
  room: RoomHost, uid: string, args: { name?: string; role?: 'player' | 'audience' }, look: SeatLook,
): ActionOutcome {
  const meta = requireMeta(room);
  const name = String(args.name ?? 'Player').slice(0, 20);
  const seats = room.seats();
  const existing = seats[uid];
  const seatFor = (isAudience: boolean, seatIndex: number): SeatRecord => ({
    name, isBot: false, seatIndex, isAudience, connected: true, handCount: 0, status: isAudience ? 'out' : 'active', turn: false,
    ...lookFields(look),
  });

  if (args.role === 'audience') {
    // A spectator already in the room may re-enter; only a new one is rejected once the room is full of watchers.
    if (!existing?.isAudience && audienceSeatCount(seats) >= MAX_AUDIENCE) throw new ActionError('Spectator limit reached', 'spectatorLimit');
    const seatIndex = existing?.seatIndex ?? claimSeatIndex(room);
    room.putMembers({ ...room.members(), [uid]: true });
    room.putSeats({ ...room.seats(), [uid]: seatFor(true, seatIndex) });
    return 'changed';
  }

  if (existing && !existing.isAudience && existing.status === 'active') return 'unchanged'; // already in play
  const live = LIVE_PHASES.has(meta.phase);
  if (live && room.game()?.players.some((p) => p.id === uid && p.knockedOut)) {
    throw new ActionError('You were knocked out of this game', 'knockedOut');
  }
  if (live && meta.lateJoin === false) throw new ActionError('This room does not take players mid-game', 'lateJoinClosed');
  if ((!existing || existing.isAudience) && playerSeatCount(seats) >= meta.maxPlayers) {
    // A full room with a bot in it: the newcomer takes the bot's seat (and, mid-game, its hand).
    const botId = takeableBot(seats);
    if (!botId) throw new ActionError('Room is full', 'roomFull');
    claimPlayerEntry(room, uid);
    const { [botId]: bot, ...rest } = room.seats();
    room.putMembers({ ...room.members(), [uid]: true });
    room.putSeats({ ...rest, [uid]: seatFor(false, bot.seatIndex) });
    if (live) room.applyGame((s) => takeOverSeat(s, botId, { id: uid, name, isBot: false }));
    return 'changed';
  }
  claimPlayerEntry(room, uid);
  const seatIndex = existing?.seatIndex ?? claimSeatIndex(room);
  room.putMembers({ ...room.members(), [uid]: true });
  room.putSeats({ ...room.seats(), [uid]: seatFor(false, seatIndex) });
  // Seat metadata first; in a live game the engine then projects hand count / status / turn over it.
  if (LIVE_PHASES.has(meta.phase)) room.applyGame((s) => seatPlayer(s, { id: uid, name, isBot: false }));
  return 'changed';
}

/** The active bot with the lowest seat a joining human may take over, if any. */
function takeableBot(seats: Record<string, SeatRecord>): string | undefined {
  return Object.entries(seats)
    .filter(([, s]) => s.isBot && !s.isAudience && s.status === 'active')
    .sort(([, a], [, b]) => a.seatIndex - b.seatIndex)[0]?.[0];
}

/** Host-only: list the room publicly or not, and allow or refuse players joining a game in progress. */
function updateRoomSettings(room: RoomHost, uid: string, args: { isPublic?: boolean; lateJoin?: boolean }): ActionOutcome {
  const meta = requireMeta(room);
  if (meta.hostId !== uid) throw new ActionError('Only the host may change room settings', 'onlyHostSettings');
  room.putMeta({ ...meta, ...(args.isPublic !== undefined ? { isPublic: args.isPublic } : {}), ...(args.lateJoin !== undefined ? { lateJoin: args.lateJoin } : {}) });
  return 'changed';
}

/** What a player's account adds to their seat: verified photo and chosen achievement badge. */
export interface SeatLook { photoUrl: string | null; badge: AchievementId | null }
export const NO_LOOK: SeatLook = { photoUrl: null, badge: null };

/** Seat fields for a look; null parts are left out rather than stored as undefined. */
function lookFields({ photoUrl, badge }: SeatLook): Pick<SeatRecord, 'photoUrl' | 'badge'> {
  return { ...(photoUrl !== null ? { photoUrl } : {}), ...(badge !== null ? { badge } : {}) };
}

/** Seats with `uid`'s look replaced; the same object when nothing changes. */
export function withSeatLook(seats: Record<string, SeatRecord>, uid: string, look: SeatLook): Record<string, SeatRecord> {
  const seat = seats[uid];
  if (!seat || ((seat.photoUrl ?? null) === look.photoUrl && (seat.badge ?? null) === look.badge)) return seats;
  const next: SeatRecord = { ...seat };
  delete next.photoUrl;
  delete next.badge;
  return { ...seats, [uid]: { ...next, ...lookFields(look) } };
}

function addBot(room: RoomHost, uid: string): ActionOutcome {
  const meta = requireMeta(room);
  if (meta.hostId !== uid) throw new ActionError('Only the host may add bots', 'onlyHostAddBots');
  if (meta.phase !== 'lobby') throw new ActionError('Game already started', 'gameAlreadyStarted');
  if (playerSeatCount(room.seats()) >= meta.maxPlayers) throw new ActionError('Room is full', 'roomFull');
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
  if (meta.hostId !== uid) throw new ActionError('Only the host may remove bots', 'onlyHostRemoveBots');
  if (meta.phase !== 'lobby') throw new ActionError('Game already started', 'gameAlreadyStarted');
  const { [botId]: seat, ...rest } = room.seats();
  if (!seat?.isBot) throw new ActionError('No such bot', 'noSuchBot');
  room.putSeats(rest);
  return 'changed';
}

/** Stop playing but stay in the room as a spectator. */
function becomeAudience(room: RoomHost, uid: string): ActionOutcome {
  const meta = requireMeta(room);
  const seat = room.seats()[uid];
  if (!seat) throw new ActionError('You are not in this room', 'notInRoom');
  // An active player forfeits out of the live game first so the turn moves on.
  if (LIVE_PHASES.has(meta.phase) && seat.status === 'active' && !seat.isAudience) room.applyGame((s) => forfeit(s, uid));
  const current = room.seats()[uid];
  room.putSeats({ ...room.seats(), [uid]: { ...current, isAudience: true, status: 'out', turn: false } });
  return 'changed';
}

function returnToLobby(room: RoomHost, uid: string): ActionOutcome {
  const meta = requireMeta(room);
  if (meta.phase !== 'gameOver') throw new ActionError('Game is not finished', 'gameNotFinished');
  if (!room.members()[uid]) throw new ActionError('You are not in this room', 'notInRoom');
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
  if (meta.hostId !== uid) throw new ActionError('Only the host may delete the room', 'onlyHostDelete');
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

/** What an action asks the RoomDO to do besides replying: push state, tear down, peek, broadcast chat. */
export interface ActionResult { outcome: ActionOutcome; peek?: Peek; chat?: ChatMsg }
export interface ActionContext { now: number; newSeed: () => string; look?: SeatLook }

/** Run one action for `uid`. Throws ActionError with the client-facing message. */
export function runAction(room: RoomHost, uid: string, action: Action, ctx: ActionContext): ActionResult {
  switch (action.action) {
    case 'join': return { outcome: join(room, uid, action.args, ctx.look ?? NO_LOOK) };
    case 'addBot': return { outcome: addBot(room, uid) };
    case 'removeBot': return { outcome: removeBot(room, uid, action.args.botId) };
    case 'becomeAudience': return { outcome: becomeAudience(room, uid) };
    case 'returnToLobby': return { outcome: returnToLobby(room, uid) };
    case 'deleteRoom': return { outcome: deleteRoom(room, uid) };
    case 'leave': return { outcome: leave(room, uid) };
    case 'start':
      startGame(room, uid, ctx.newSeed(), ctx.now);
      return { outcome: 'changed' };
    case 'move': {
      const peek = submitMove(room, uid, action.args.move);
      return peek ? { outcome: 'changed', peek } : { outcome: 'changed' };
    }
    case 'pause':
      pauseGame(room, uid, ctx.now);
      return { outcome: 'changed' };
    case 'resume': return { outcome: resumeGame(room, uid, ctx.now) ? 'changed' : 'unchanged' };
    case 'chat': return { outcome: 'unchanged', chat: postChat(room, uid, action.args.kind, action.args.body, ctx.now) };
    case 'report':
      reportChat(room, uid, action.args.messageId, room.meta()?.code ?? '', ctx.now);
      return { outcome: 'unchanged' };
    case 'updateRoomSettings': return { outcome: updateRoomSettings(room, uid, action.args) };
    case 'setChatMuted':
      setChatMuted(room, uid, action.args.uid, action.args.muted);
      return { outcome: 'changed' };
  }
}
