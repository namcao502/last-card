// Room flow over the WebSocket: leave, host hand-over, delete, returnToLobby, presence, idle reaping.
import { describe, expect, it } from 'vitest';
import { env } from 'cloudflare:workers';
import { runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { createGame, DEFAULT_CONFIG, type GameState } from '@last-card/engine';
import { CLOSE_ROOM_DELETED } from '@last-card/protocol';
import { ROOM_KEYS, type RoomRecord } from '../src/room-store';
import { ROOM_IDLE_MS } from '../src/lifecycle';
import { connect, lobbyEntry, newRoomCode, openSocket } from './helpers';

/** What a client that connects to a room that is gone gets. */
async function closeCode(code: string): Promise<unknown> {
  return (await openSocket(code)).next();
}

/** Seed a live game for the given seated players (no `start` action until Task 4). */
async function seedGame(code: string, ids: string[]): Promise<void> {
  await runInDurableObject(env.ROOM.getByName(code), async (_room, state) => {
    const game = createGame(ids.map((id) => ({ id, name: id, isBot: false })), DEFAULT_CONFIG, 'seed');
    const meta = state.storage.kv.get<RoomRecord>(ROOM_KEYS.meta)!;
    state.storage.kv.put(ROOM_KEYS.game, game);
    state.storage.kv.put(ROOM_KEYS.meta, { ...meta, phase: game.phase });
  });
}

async function readGame(code: string): Promise<GameState | undefined> {
  return runInDurableObject(env.ROOM.getByName(code), async (_room, state) => state.storage.kv.get<GameState>(ROOM_KEYS.game));
}

describe('leave', () => {
  it('hands the host role to the remaining human with the lowest seat', async () => {
    const code = await newRoomCode('lh');
    const host = await connect(code, 'lh', { member: true });
    const a = await connect(code, 'la');
    await a.act('join', { name: 'A' });
    const b = await connect(code, 'lb');
    await b.act('join', { name: 'B' });
    expect(await host.act('leave')).toMatchObject({ ok: true });
    const state = await b.waitState((s) => s.meta.hostId !== 'lh');
    expect(state.meta.hostId).toBe('la');
    expect(state.seats.map((s) => s.id)).toEqual(['la', 'lb']);
    expect((await lobbyEntry(code))?.hostId).toBe('la');
  });

  it('deletes the room when the last human leaves', async () => {
    const code = await newRoomCode('oh');
    const host = await connect(code, 'oh', { member: true });
    await host.act('addBot');
    expect(await host.act('leave')).toMatchObject({ ok: true });
    expect(await host.closed).toBe(CLOSE_ROOM_DELETED);
    expect(await closeCode(code)).toEqual({ kind: 'close', code: CLOSE_ROOM_DELETED });
    expect(await lobbyEntry(code)).toBeUndefined();
  });

  it('forfeits a player leaving a live game', async () => {
    const code = await newRoomCode('gh');
    const p = await connect(code, 'gp');
    await p.act('join', { name: 'P' });
    await seedGame(code, ['gh', 'gp']);
    expect(await p.act('leave')).toMatchObject({ ok: true });
    expect((await readGame(code))?.players.find((x) => x.id === 'gp')?.status).toBe('out');
  });

  it('seats a player joining a live game through the engine', async () => {
    const code = await newRoomCode('sh');
    await seedGame(code, ['sh']);
    const p = await connect(code, 'sp');
    expect(await p.act('join', { name: 'P' })).toMatchObject({ ok: true });
    expect((await readGame(code))?.players.some((x) => x.id === 'sp')).toBe(true);
    const seat = (await p.waitState()).seats.find((s) => s.id === 'sp');
    expect(seat?.handCount).toBeGreaterThan(0);
  });
});

describe('deleteRoom', () => {
  it('is host-only and closes every socket', async () => {
    const code = await newRoomCode('dh');
    const host = await connect(code, 'dh', { member: true });
    const g = await connect(code, 'dg');
    await g.act('join', { name: 'G' });
    expect(await g.act('deleteRoom')).toMatchObject({ ok: false, error: 'Only the host may delete the room' });
    expect(await host.act('deleteRoom')).toMatchObject({ ok: true });
    expect(await g.closed).toBe(CLOSE_ROOM_DELETED);
    expect(await closeCode(code)).toEqual({ kind: 'close', code: CLOSE_ROOM_DELETED });
    expect(await lobbyEntry(code)).toBeUndefined();
  });
});

describe('returnToLobby', () => {
  it('requires a finished game and a member, then resets seats and drops the game', async () => {
    const code = await newRoomCode('th');
    const host = await connect(code, 'th', { member: true });
    const outsider = await connect(code, 'tx');
    expect(await host.act('returnToLobby')).toMatchObject({ ok: false, error: 'Game is not finished' });
    await seedGame(code, ['th']);
    await runInDurableObject(env.ROOM.getByName(code), async (_room, state) => {
      const meta = state.storage.kv.get<RoomRecord>(ROOM_KEYS.meta)!;
      state.storage.kv.put(ROOM_KEYS.meta, { ...meta, phase: 'gameOver' });
    });
    expect(await outsider.act('returnToLobby')).toMatchObject({ ok: false, error: 'You are not in this room' });
    expect(await host.act('returnToLobby')).toMatchObject({ ok: true });
    const state = await host.waitState((s) => s.meta.phase === 'lobby' && s.seats[0].handCount === 0);
    expect(state.seats[0]).toMatchObject({ status: 'active', turn: false });
    expect(await readGame(code)).toBeUndefined();
  });
});

describe('presence and idle reaping', () => {
  it('pushes presence on connect and disconnect', async () => {
    const code = await newRoomCode('qh');
    const host = await connect(code, 'qh', { member: true });
    const p = await connect(code, 'qp');
    await p.act('join', { name: 'P' });
    await host.waitState((s) => s.presence.qp?.online === true);
    p.ws.close(1000);
    const state = await host.waitState((s) => s.presence.qp?.online === false);
    expect(state.presence.qp.lastSeen).toBeGreaterThan(0);
  });

  it('keeps an idle room until the window passes, then the alarm deletes it', async () => {
    const code = await newRoomCode('zh');
    const host = await connect(code, 'zh', { member: true });
    host.ws.close(1000);
    await host.closed;
    const stub = env.ROOM.getByName(code);
    // Forcing the idle alarm early must not reap a room that was online moments ago.
    expect(await runDurableObjectAlarm(stub)).toBe(true);
    expect(await lobbyEntry(code)).toBeDefined();
    await runInDurableObject(stub, async (_room, state) => {
      const old = Date.now() - ROOM_IDLE_MS - 1000;
      const meta = state.storage.kv.get<RoomRecord>(ROOM_KEYS.meta)!;
      state.storage.kv.put(ROOM_KEYS.meta, { ...meta, createdAt: old });
      state.storage.kv.put(ROOM_KEYS.lastSeen, { zh: old });
      state.storage.kv.put(ROOM_KEYS.due, { idle: old }); // the re-armed alarm now finds idle due
    });
    expect(await runDurableObjectAlarm(stub)).toBe(true);
    expect(await closeCode(code)).toEqual({ kind: 'close', code: CLOSE_ROOM_DELETED });
    expect(await lobbyEntry(code)).toBeUndefined();
  });
});
