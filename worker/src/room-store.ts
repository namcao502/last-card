// Typed access to a RoomDO's synchronous KV storage. Kept out of the DO class so writers are not RPC-callable.
import { activeId, type GameState } from '@last-card/engine';
import type { AchievementId, ChatMsg, RoomMeta, SeatRow } from '@last-card/protocol';
import { nextTally, type GameTally } from './achievements';

/** Stored meta: the client-facing RoomMeta plus server-only fields. */
/** Stored meta: `lateJoin` is optional because rooms created before it existed lack it (read as on). */
export interface RoomRecord extends Omit<RoomMeta, 'lateJoin' | 'myResult' | 'unlocked'> { createdAt: number; seatCounter: number; lateJoin?: boolean }
export type SeatRecord = Omit<SeatRow, 'id'>;
export interface ParticipantRecord { playerEntries: number }
export interface ChatReport { targetUid: string; targetName: string; body: string; ts: number }
/** Alarm due-times by purpose (idle, clock, bot, turn, grace). The alarm is set to the earliest. */
export type DueTimes = Record<string, number>;
/** Clock of a timed game: when it ends, or what is left of it while paused. */
export type GameClock = { endsAt: number } | { leftMs: number };
/** Achievements the game with this seed unlocked, by uid. */
export interface GameUnlocks { seed: string; byUid: Record<string, AchievementId[]> }

export const ROOM_KEYS = {
  meta: 'meta',
  seats: 'seats',
  members: 'members',
  participants: 'participants',
  lastSeen: 'lastSeen',
  game: 'game',
  due: 'due',
  turnDeadline: 'turnDeadline',
  chat: 'chat',
  chatMuted: 'chatMuted',
  chatRate: 'chatRate',
  reports: 'reports',
  statsRecorded: 'statsRecorded',
  gameClock: 'gameClock',
  gameTally: 'gameTally',
  gameUnlocks: 'gameUnlocks',
  lobbySent: 'lobbySent',
} as const;

/** `lobbySent` of a room the directory was told to take off the list. */
export const NOT_LISTED = '';

export class RoomStore {
  // Set by every game write; the RoomDO re-plans turn timers when it finds it set.
  private gameDirty = false;

  constructor(private readonly kv: SyncKvStorage) {}

  markGameDirty(): void { this.gameDirty = true; }
  takeGameDirty(): boolean {
    const dirty = this.gameDirty;
    this.gameDirty = false;
    return dirty;
  }

  turnDeadline(): number | null { return this.kv.get<number>(ROOM_KEYS.turnDeadline) ?? null; }
  putTurnDeadline(at: number | null): void {
    if (at === null) this.kv.delete(ROOM_KEYS.turnDeadline);
    else this.kv.put(ROOM_KEYS.turnDeadline, at);
  }
  chat(): ChatMsg[] { return this.kv.get<ChatMsg[]>(ROOM_KEYS.chat) ?? []; }
  putChat(chat: ChatMsg[]): void { this.kv.put(ROOM_KEYS.chat, chat); }
  chatMuted(): Record<string, true> { return this.kv.get<Record<string, true>>(ROOM_KEYS.chatMuted) ?? {}; }
  putChatMuted(muted: Record<string, true>): void { this.kv.put(ROOM_KEYS.chatMuted, muted); }
  chatRate(): Record<string, number> { return this.kv.get<Record<string, number>>(ROOM_KEYS.chatRate) ?? {}; }
  putChatRate(rate: Record<string, number>): void { this.kv.put(ROOM_KEYS.chatRate, rate); }
  /** Keyed `${reporterUid}/${msgId}`. */
  reports(): Record<string, ChatReport> { return this.kv.get<Record<string, ChatReport>>(ROOM_KEYS.reports) ?? {}; }
  putReports(reports: Record<string, ChatReport>): void { this.kv.put(ROOM_KEYS.reports, reports); }

  meta(): RoomRecord | undefined { return this.kv.get<RoomRecord>(ROOM_KEYS.meta); }
  seats(): Record<string, SeatRecord> { return this.kv.get<Record<string, SeatRecord>>(ROOM_KEYS.seats) ?? {}; }
  members(): Record<string, true> { return this.kv.get<Record<string, true>>(ROOM_KEYS.members) ?? {}; }
  participants(): Record<string, ParticipantRecord> {
    return this.kv.get<Record<string, ParticipantRecord>>(ROOM_KEYS.participants) ?? {};
  }
  lastSeen(): Record<string, number> { return this.kv.get<Record<string, number>>(ROOM_KEYS.lastSeen) ?? {}; }
  game(): GameState | undefined { return this.kv.get<GameState>(ROOM_KEYS.game); }
  /** Seed of the last game already sent to the leaderboard (each game is counted once). */
  statsRecorded(): string | undefined { return this.kv.get<string>(ROOM_KEYS.statsRecorded); }
  putStatsRecorded(seed: string): void { this.kv.put(ROOM_KEYS.statsRecorded, seed); }
  /** Undefined for a game without a time limit. */
  gameClock(): GameClock | undefined { return this.kv.get<GameClock>(ROOM_KEYS.gameClock); }
  putGameClock(clock: GameClock | undefined): void {
    if (clock === undefined) this.kv.delete(ROOM_KEYS.gameClock);
    else this.kv.put(ROOM_KEYS.gameClock, clock);
  }
  /** Achievement totals of the current game, updated by every game write. */
  gameTally(): GameTally | undefined { return this.kv.get<GameTally>(ROOM_KEYS.gameTally); }
  gameUnlocks(): GameUnlocks | undefined { return this.kv.get<GameUnlocks>(ROOM_KEYS.gameUnlocks); }
  /** Add unlocks of the game with this seed; dropped when that game is gone (new game, room deleted) meanwhile. */
  addGameUnlocks(seed: string, added: Record<string, AchievementId[]>): void {
    if (Object.keys(added).length === 0 || this.game()?.seed !== seed) return;
    const stored = this.gameUnlocks();
    const before = stored?.seed === seed ? stored.byUid : {};
    const byUid = Object.fromEntries(Object.entries(added).map(([uid, ids]) => [uid, [...(before[uid] ?? []), ...ids]]));
    this.kv.put(ROOM_KEYS.gameUnlocks, { seed, byUid: { ...before, ...byUid } } satisfies GameUnlocks);
  }
  /** The lobby entry (JSON) the directory was last told, NOT_LISTED, or undefined when it has to be told again. */
  lobbySent(): string | undefined { return this.kv.get<string>(ROOM_KEYS.lobbySent); }
  putLobbySent(sent: string | undefined): void {
    if (sent === undefined) this.kv.delete(ROOM_KEYS.lobbySent);
    else this.kv.put(ROOM_KEYS.lobbySent, sent);
  }
  due(): DueTimes { return this.kv.get<DueTimes>(ROOM_KEYS.due) ?? {}; }

  putMeta(meta: RoomRecord): void { this.kv.put(ROOM_KEYS.meta, meta); }
  putSeats(seats: Record<string, SeatRecord>): void { this.kv.put(ROOM_KEYS.seats, seats); }
  putMembers(members: Record<string, true>): void { this.kv.put(ROOM_KEYS.members, members); }
  putParticipants(participants: Record<string, ParticipantRecord>): void { this.kv.put(ROOM_KEYS.participants, participants); }
  putLastSeen(lastSeen: Record<string, number>): void { this.kv.put(ROOM_KEYS.lastSeen, lastSeen); }
  putDue(due: DueTimes): void { this.kv.put(ROOM_KEYS.due, due); }

  /** Transform the stored game (no-op without one), as applyAuthoritative did. */
  applyGame(transform: (state: GameState) => GameState): void {
    const current = this.game();
    if (!current) return;
    this.putGame(transform(current));
  }

  /** Store a game and project phase + per-seat handCount / status / turn onto the room. */
  putGame(next: GameState): void {
    this.kv.put(ROOM_KEYS.game, next);
    this.kv.put(ROOM_KEYS.gameTally, nextTally(this.gameTally(), next));
    this.gameDirty = true;
    const turnId = activeId(next);
    const seats = this.seats();
    const projected = Object.fromEntries(Object.entries(seats).map(([id, seat]) => {
      const player = next.players.find((p) => p.id === id);
      return [id, player ? { ...seat, handCount: player.hand.length, status: player.status, turn: turnId === id } : seat];
    }));
    this.putSeats(projected);
    const meta = this.meta();
    if (meta && meta.phase !== next.phase) this.putMeta({ ...meta, phase: next.phase }); // most moves keep the phase
  }

  clearGame(): void {
    this.kv.delete(ROOM_KEYS.game);
    this.kv.delete(ROOM_KEYS.gameClock);
    this.gameDirty = true;
  }
}
