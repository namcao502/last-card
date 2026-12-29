// What a move costs: storage rows are the daily quota that runs out first, and the lobby directory is shared by every room.
import { env } from 'cloudflare:workers';
import { runInDurableObject } from 'cloudflare:test';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { StateMessage } from '@last-card/protocol';
import { DIRECTORY_NAME } from '../src/directory';
import { consumeRate, RATE_LIMITS } from '../src/ratelimit';
import { connect, lobbyEntry, newRoomCode, type RoomClient } from './helpers';
import { editGame, forceDue, readDue, readGame } from './game-helpers';

const playing = (s: StateMessage): boolean => s.meta.phase === 'playing' && s.pub !== null;

const inDirectory = (run: (sql: SqlStorage) => void): Promise<void> =>
  runInDurableObject(env.DIRECTORY.getByName(DIRECTORY_NAME), async (_dir, state) => run(state.storage.sql));

/** Drop the room's lobby row behind the room's back: it only returns if the room sends its entry again. */
const dropRow = (code: string): Promise<void> => inDirectory((sql) => { sql.exec('DELETE FROM lobby WHERE code = ?', code); });

/** The storage calls every RoomDO makes from here on. */
async function countWrites(code: string) {
  return runInDurableObject(env.ROOM.getByName(code), async (_room, state) => ({
    put: vi.spyOn(Object.getPrototypeOf(state.storage.kv) as SyncKvStorage, 'put'),
    setAlarm: vi.spyOn(Object.getPrototypeOf(state.storage) as DurableObjectStorage, 'setAlarm'),
  }));
}
const keysOf = (put: { mock: { calls: unknown[][] } }): string[] => put.mock.calls.map((c) => String(c[0])).sort();

async function startedRoom(host: string, guest: string): Promise<{ code: string; players: RoomClient[] }> {
  const code = await newRoomCode(host);
  const h = await connect(code, host, { member: true });
  const g = await connect(code, guest);
  await g.act('join', { name: 'Guest' });
  await h.act('start');
  await Promise.all([h.waitState(playing), g.waitState(playing)]);
  return { code, players: [h, g] };
}

/** The first player draws; resolves once both players got the new state. */
async function draw({ players }: { players: RoomClient[] }): Promise<void> {
  const rev = (await players[0].waitState(playing)).pub?.rev ?? 0;
  expect((await players[0].act('move', { move: { type: 'draw', playerId: players[0].uid } })).ok).toBe(true);
  await Promise.all(players.map((p) => p.waitState((s) => (s.pub?.rev ?? 0) > rev)));
}

afterEach(() => { vi.restoreAllMocks(); });

describe('storage writes per move', () => {
  it('a human move writes only the records it changed', async () => {
    const room = await startedRoom('wbh', 'wbg');
    const { put, setAlarm } = await countWrites(room.code);
    await draw(room);
    expect(keysOf(put)).toEqual(['due', 'game', 'gameTally', 'seats', 'turnDeadline']);
    expect(setAlarm).toHaveBeenCalledTimes(1);
  });

  it('a bot move writes its timers once and leaves the next one armed', async () => {
    const code = await newRoomCode('wbb');
    const host = await connect(code, 'wbb', { member: true });
    await host.act('addBot');
    await host.act('start');
    await host.waitState(playing);
    await editGame(code, (g) => ({ ...g, turnIndex: 1 }));
    const { put, setAlarm } = await countWrites(code);
    await forceDue(code, 'bot');
    // forceDue itself puts `due` and sets the alarm once.
    expect(keysOf(put)).toEqual(['due', 'due', 'game', 'gameTally', 'seats', 'turnDeadline']);
    expect(setAlarm).toHaveBeenCalledTimes(2);
    const armed = await runInDurableObject(env.ROOM.getByName(code), async (_room, state) => state.storage.getAlarm());
    expect(armed).toBe(Math.min(...Object.values(await readDue(code))));
  });

  it('a timer with nothing left to do is cleared and the other timers stay armed', async () => {
    const code = await newRoomCode('wbn');
    await connect(code, 'wbn', { member: true });
    await forceDue(code, 'bot'); // no game: the bot timer is stale
    const due = await readDue(code);
    expect(due.bot).toBeUndefined();
    const armed = await runInDurableObject(env.ROOM.getByName(code), async (_room, state) => state.storage.getAlarm());
    expect(armed).toBe(due.idle);
  });

  it('counting a rate-limited call again rewrites one row', async () => {
    const code = await newRoomCode('wbr');
    await runInDurableObject(env.ROOM.getByName(code), async (_room, state) => {
      const { sql } = state.storage;
      expect(consumeRate(sql, 'x', 'submitMove', 1000)).toBe(true);
      const exec = vi.spyOn(Object.getPrototypeOf(sql) as SqlStorage, 'exec');
      expect(consumeRate(sql, 'x', 'submitMove', 1001)).toBe(true);
      const written = exec.mock.results.reduce((n, r) => n + (r.value as SqlStorageCursor<Record<string, SqlStorageValue>>).rowsWritten, 0);
      expect(written).toBe(1);
      for (let i = 2; i < RATE_LIMITS.submitMove.max; i++) consumeRate(sql, 'x', 'submitMove', 1002);
      expect(consumeRate(sql, 'x', 'submitMove', 1003)).toBe(false);
      expect(consumeRate(sql, 'x', 'submitMove', 1000 + RATE_LIMITS.submitMove.windowMs)).toBe(true);
    });
  });
});

describe('lobby directory', () => {
  it('is told only when the room entry changes', async () => {
    const room = await startedRoom('wlh', 'wlg');
    expect((await lobbyEntry(room.code))?.phase).toBe('playing');
    await dropRow(room.code);
    await draw(room);
    expect(await lobbyEntry(room.code)).toBeUndefined();
    await room.players[0].act('updateRoomSettings', { lateJoin: false });
    await vi.waitFor(async () => expect(await lobbyEntry(room.code)).toMatchObject({ lateJoin: false }));
  });

  it('gets the entry back after the room was hidden and shown again unchanged', async () => {
    const code = await newRoomCode('wls');
    const host = await connect(code, 'wls', { member: true });
    await host.act('updateRoomSettings', { isPublic: false });
    await vi.waitFor(async () => expect(await lobbyEntry(code)).toBeUndefined());
    await host.act('updateRoomSettings', { isPublic: true });
    await vi.waitFor(async () => expect(await lobbyEntry(code)).toBeDefined());
  });

  it('does not hold up the table when it fails, and is told again at the next change', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const room = await startedRoom('wfh', 'wfg');
    const host = room.players[0];
    await inDirectory((sql) => { sql.exec('ALTER TABLE lobby RENAME TO lobby_off'); });
    try {
      await host.act('updateRoomSettings', { lateJoin: false });
      await room.players[1].waitState((s) => s.meta.lateJoin === false);
    } finally {
      await inDirectory((sql) => { sql.exec('ALTER TABLE lobby_off RENAME TO lobby'); });
    }
    expect((await lobbyEntry(room.code))?.lateJoin).toBe(true);
    await draw(room);
    await vi.waitFor(async () => expect((await lobbyEntry(room.code))?.lateJoin).toBe(false));
    expect((await readGame(room.code))?.phase).toBe('playing');
  });
});
