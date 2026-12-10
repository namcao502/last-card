// Typed access to a RoomDO's synchronous KV storage. Kept out of the DO class so writers are not RPC-callable.
import { activeId, type GameState } from '@last-card/engine';
import type { RoomMeta, SeatRow } from '@last-card/protocol';
import type { RoomHost } from './room-actions';

/** Stored meta: the client-facing RoomMeta plus server-only fields. */
export interface RoomRecord extends RoomMeta { createdAt: number; isPublic: boolean; seatCounter: number }
export type SeatRecord = Omit<SeatRow, 'id'>;
export interface ParticipantRecord { playerEntries: number }
/** Alarm due-times by purpose ('idle' now; Task 4 adds bot / turn / grace). The alarm is set to the earliest. */
export type DueTimes = Record<string, number>;

export const ROOM_KEYS = {
  meta: 'meta',
  seats: 'seats',
  members: 'members',
  participants: 'participants',
  lastSeen: 'lastSeen',
  game: 'game',
  due: 'due',
} as const;

export class RoomStore implements RoomHost {
  constructor(private readonly kv: SyncKvStorage) {}

  meta(): RoomRecord | undefined { return this.kv.get<RoomRecord>(ROOM_KEYS.meta); }
  seats(): Record<string, SeatRecord> { return this.kv.get<Record<string, SeatRecord>>(ROOM_KEYS.seats) ?? {}; }
  members(): Record<string, true> { return this.kv.get<Record<string, true>>(ROOM_KEYS.members) ?? {}; }
  participants(): Record<string, ParticipantRecord> {
    return this.kv.get<Record<string, ParticipantRecord>>(ROOM_KEYS.participants) ?? {};
  }
  lastSeen(): Record<string, number> { return this.kv.get<Record<string, number>>(ROOM_KEYS.lastSeen) ?? {}; }
  game(): GameState | undefined { return this.kv.get<GameState>(ROOM_KEYS.game); }
  due(): DueTimes { return this.kv.get<DueTimes>(ROOM_KEYS.due) ?? {}; }

  putMeta(meta: RoomRecord): void { this.kv.put(ROOM_KEYS.meta, meta); }
  putSeats(seats: Record<string, SeatRecord>): void { this.kv.put(ROOM_KEYS.seats, seats); }
  putMembers(members: Record<string, true>): void { this.kv.put(ROOM_KEYS.members, members); }
  putParticipants(participants: Record<string, ParticipantRecord>): void { this.kv.put(ROOM_KEYS.participants, participants); }
  putLastSeen(lastSeen: Record<string, number>): void { this.kv.put(ROOM_KEYS.lastSeen, lastSeen); }
  putDue(due: DueTimes): void { this.kv.put(ROOM_KEYS.due, due); }

  /** Store the transformed game and project phase + per-seat handCount / status / turn, as project() did. */
  applyGame(transform: (state: GameState) => GameState): void {
    const current = this.game();
    if (!current) return;
    const next = transform(current);
    this.kv.put(ROOM_KEYS.game, next);
    const turnId = activeId(next);
    const seats = this.seats();
    const projected = Object.fromEntries(Object.entries(seats).map(([id, seat]) => {
      const player = next.players.find((p) => p.id === id);
      return [id, player ? { ...seat, handCount: player.hand.length, status: player.status, turn: turnId === id } : seat];
    }));
    this.putSeats(projected);
    const meta = this.meta();
    if (meta) this.putMeta({ ...meta, phase: next.phase });
  }

  clearGame(): void { this.kv.delete(ROOM_KEYS.game); }
}
