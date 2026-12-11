// Game flow over the WebSocket, plus timers and Eye.
import { describe, expect, it } from 'vitest';
import type { Card } from '@last-card/engine';
import type { PeekMessage, StateMessage } from '@last-card/protocol';
import { connect, lobbyEntry, newRoomCode, type RoomClient } from './helpers';
import { editGame, forceDue, readGame } from './game-helpers';

/** Host `${p}h` plus a joined player `${p}p`, both online. */
async function twoPlayers(p: string): Promise<{ code: string; host: RoomClient; guest: RoomClient }> {
  const code = await newRoomCode(`${p}h`);
  const host = await connect(code, `${p}h`, { member: true });
  const guest = await connect(code, `${p}p`);
  await guest.act('join', { name: 'Guest' });
  return { code, host, guest };
}

const playing = (s: StateMessage): boolean => s.meta.phase === 'playing' && s.pub !== null;

describe('start', () => {
  it('is host-only, needs 2 players, deals once and marks the lobby entry playing', async () => {
    const code = await newRoomCode('sth');
    const host = await connect(code, 'sth', { member: true });
    expect(await host.act('start')).toMatchObject({ ok: false, error: 'Need at least 2 players' });
    const guest = await connect(code, 'stp');
    await guest.act('join', { name: 'Guest' });
    expect(await guest.act('start')).toMatchObject({ ok: false, error: 'Only the host may start' });
    expect(await host.act('start')).toMatchObject({ ok: true });
    expect(await host.act('start')).toMatchObject({ ok: false, error: 'Game already started' });
    const state = await host.waitState(playing);
    expect(state.seats.map((s) => s.handCount)).toEqual([7, 7]);
    expect((await lobbyEntry(code))?.phase).toBe('playing');
  });
});

describe('state snapshot', () => {
  it('sends each member only their own hand, plus the full public view', async () => {
    const { host, guest } = await twoPlayers('lk');
    await host.act('start');
    const hs = await host.waitState(playing);
    const gs = await guest.waitState(playing);
    expect(hs.hand).toHaveLength(7);
    expect(gs.hand).toHaveLength(7);
    const hostJson = JSON.stringify(hs);
    for (const c of gs.hand) expect(hostJson).not.toContain(`"${c.id}"`);
    const pub = hs.pub as unknown as Record<string, unknown>;
    expect(pub.players).toBeUndefined();
    expect(pub.you).toBeUndefined();
    expect(pub).toHaveProperty('phase', 'playing');
    expect(pub).toHaveProperty('pendingUntil');
    expect(pub).toHaveProperty('recycleCopies');
    expect(typeof pub.rev).toBe('number');
    expect(hs.pub?.turnDeadline).toBeGreaterThan(hs.now);
    expect(hs.pub?.turnId).toBe('lkh');
  });
});

describe('move', () => {
  it('rejects foreign, malformed and illegal moves, then commits a legal one', async () => {
    const { host, guest } = await twoPlayers('mv');
    await host.act('start');
    await host.waitState(playing);
    expect(await guest.act('move', { move: { type: 'draw', playerId: 'mvh' } })).toMatchObject({ ok: false, error: 'You may only move for yourself' });
    expect(await guest.act('move', { move: { type: 'fly', playerId: 'mvp' } })).toMatchObject({ ok: false, error: 'Malformed move' });
    const outOfTurn = await guest.act('move', { move: { type: 'draw', playerId: 'mvp' } });
    expect(outOfTurn.ok).toBe(false);
    expect(outOfTurn).toMatchObject({ ok: false, code: 'notYourTurn' });
    expect(outOfTurn.error).toBeTruthy();
    expect(await host.act('move', { move: { type: 'draw', playerId: 'mvh' } })).toMatchObject({ ok: true });
    const state = await host.waitState((s) => s.seats[0].handCount === 8);
    expect(state.hand).toHaveLength(8);
  });

  it('sends an Eye reveal only to the peeker', async () => {
    const { code, host, guest } = await twoPlayers('ey');
    await host.act('start');
    await host.waitState(playing);
    const eye: Card = { id: 'eye-test', color: 'black', kind: 'eye', value: null };
    await editGame(code, (g) => ({
      ...g, turnIndex: 0,
      players: g.players.map((p) => (p.id === 'eyh' ? { ...p, hand: [eye, ...p.hand] } : p)),
    }));
    const target = (await readGame(code))!.players.find((p) => p.id === 'eyp')!;
    const res = await host.act('move', { move: { type: 'play', playerId: 'eyh', cardIds: ['eye-test'], targetId: 'eyp' } });
    expect(res).toMatchObject({ ok: true });
    await host.waitState((s) => s.pub?.turnId === 'eyp');
    const peeks = host.received.filter((m): m is PeekMessage => m.type === 'peek');
    expect(peeks).toEqual([{ type: 'peek', targetId: 'eyp', cards: target.hand }]);
    expect(guest.received.some((m) => m.type === 'peek')).toBe(false);
  });
});

describe('pause / resume', () => {
  it('is host-only, blocks moves and turn timers, and resume restamps the deadline', async () => {
    const { code, host, guest } = await twoPlayers('pa');
    expect(await host.act('pause')).toMatchObject({ ok: false, error: 'No game in progress' });
    await host.act('start');
    await host.waitState(playing);
    expect(await guest.act('pause')).toMatchObject({ ok: false, error: 'Only the host may pause' });
    expect(await host.act('pause')).toMatchObject({ ok: true });
    const paused = await host.waitState((s) => s.meta.paused === true);
    expect(paused.pub?.turnDeadline).toBeNull();
    expect(await host.act('move', { move: { type: 'draw', playerId: 'pah' } })).toMatchObject({ ok: false, error: 'Game is paused' });
    const before = (await readGame(code))!.eventSeq;
    await forceDue(code, 'turn');
    expect((await readGame(code))!.eventSeq).toBe(before);
    expect(await guest.act('resume')).toMatchObject({ ok: false, error: 'Only the host may resume' });
    expect(await host.act('resume')).toMatchObject({ ok: true });
    const resumed = await host.waitState((s) => s.meta.paused === false);
    expect(resumed.pub?.turnDeadline).toBeGreaterThan(resumed.now);
  });
});
