// Test helpers that reach into a RoomDO's storage: seed or read the game, force a timer due.
import { env } from 'cloudflare:workers';
import { runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import type { GameState } from '@last-card/engine';
import { ROOM_KEYS, type DueTimes } from '../src/room-store';

export async function readGame(code: string): Promise<GameState | undefined> {
  return runInDurableObject(env.ROOM.getByName(code), async (_room, state) => state.storage.kv.get<GameState>(ROOM_KEYS.game));
}

/** Replace the stored game (e.g. to hand a player a specific card). Seats/meta are left as they are. */
export async function editGame(code: string, edit: (game: GameState) => GameState): Promise<void> {
  await runInDurableObject(env.ROOM.getByName(code), async (_room, state) => {
    const game = state.storage.kv.get<GameState>(ROOM_KEYS.game);
    if (!game) throw new Error('no game');
    state.storage.kv.put(ROOM_KEYS.game, edit(game));
  });
}

export async function readDue(code: string): Promise<DueTimes> {
  return runInDurableObject(env.ROOM.getByName(code), async (_room, state) => state.storage.kv.get<DueTimes>(ROOM_KEYS.due) ?? {});
}

/** Mark `purpose` as already due and run the room's alarm now. */
export async function forceDue(code: string, purpose: string): Promise<void> {
  const stub = env.ROOM.getByName(code);
  await runInDurableObject(stub, async (_room, state) => {
    const due = state.storage.kv.get<DueTimes>(ROOM_KEYS.due) ?? {};
    state.storage.kv.put(ROOM_KEYS.due, { ...due, [purpose]: Date.now() - 1 });
    await state.storage.setAlarm(Date.now() + 60_000); // make sure an alarm exists for runDurableObjectAlarm
  });
  await runDurableObjectAlarm(stub);
}

/** Pretend `uid` went offline `agoMs` ago. */
export async function setLastSeen(code: string, uid: string, agoMs: number): Promise<void> {
  await runInDurableObject(env.ROOM.getByName(code), async (_room, state) => {
    const lastSeen = state.storage.kv.get<Record<string, number>>(ROOM_KEYS.lastSeen) ?? {};
    state.storage.kv.put(ROOM_KEYS.lastSeen, { ...lastSeen, [uid]: Date.now() - agoMs });
  });
}
