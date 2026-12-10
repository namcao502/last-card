// Server-driven turns: bots, turn deadline, offline skip / forfeit, audience join mid-game.
import { describe, expect, it, vi } from 'vitest';
import { activeId } from '@last-card/engine';
import type { StateMessage } from '@last-card/protocol';
import { connect, newRoomCode } from './helpers';
import { editGame, forceDue, readDue, readGame, setLastSeen } from './game-helpers';

const playing = (s: StateMessage): boolean => s.meta.phase === 'playing' && s.pub !== null;

describe('bots', () => {
  it('schedules a bot move and plays it when the alarm runs', async () => {
    const code = await newRoomCode('bth');
    const host = await connect(code, 'bth', { member: true });
    await host.act('addBot');
    await host.act('start');
    await host.waitState(playing);
    await editGame(code, (g) => ({ ...g, turnIndex: 1 })); // hand the turn to the bot
    const before = (await readGame(code))!;
    await forceDue(code, 'bot');
    const after = (await readGame(code))!;
    expect(after.eventSeq).toBeGreaterThan(before.eventSeq);
    const botBefore = before.players[1].hand.length;
    const botAfter = after.players[1].hand.length;
    expect(botAfter !== botBefore || activeId(after) !== 'bot_1').toBe(true);
  });

  it('plays the bot on its own (real alarm) and hands the turn back', async () => {
    const code = await newRoomCode('bsh');
    const host = await connect(code, 'bsh', { member: true });
    await host.act('addBot');
    await host.act('start');
    await host.waitState(playing);
    // Host draws until the turn passes (a drawn playable card keeps the turn: drawing again keeps it and ends it).
    for (let i = 0; i < 3 && activeId((await readGame(code))!) === 'bsh'; i++) {
      await host.act('move', { move: { type: 'draw', playerId: 'bsh' } });
    }
    const handedOver = (await readGame(code))!.eventSeq;
    await vi.waitFor(async () => {
      const game = (await readGame(code))!;
      expect(game.eventSeq).toBeGreaterThan(handedOver);
      expect(activeId(game)).toBe('bsh');
    }, { timeout: 4000, interval: 100 });
    expect((await readDue(code)).bot).toBeUndefined();
  });
});

describe('turn deadline', () => {
  it('applies the safe default (draw) for an online player when the deadline passes', async () => {
    const code = await newRoomCode('tdh');
    const host = await connect(code, 'tdh', { member: true });
    const guest = await connect(code, 'tdp');
    await guest.act('join', { name: 'Guest' });
    await host.act('start');
    await host.waitState(playing);
    expect((await readDue(code)).turn).toBeGreaterThan(Date.now());
    await forceDue(code, 'turn');
    const game = (await readGame(code))!;
    expect(game.players[0].hand.length).toBe(8);
  });
});

describe('offline player on turn', () => {
  it('is skipped within the reconnect grace, then forfeited to the audience', async () => {
    const code = await newRoomCode('ofh');
    const host = await connect(code, 'ofh', { member: true });
    const away = await connect(code, 'ofp');
    await away.act('join', { name: 'Away' });
    await host.act('start');
    await host.waitState(playing);
    away.ws.close(1000);
    await host.waitState((s) => s.presence.ofp?.online === false);

    await editGame(code, (g) => ({ ...g, turnIndex: 1 }));
    await forceDue(code, 'grace');
    let game = (await readGame(code))!;
    expect(game.players[1].status).toBe('active');
    expect(activeId(game)).not.toBe('ofp');

    await editGame(code, (g) => ({ ...g, turnIndex: 1 }));
    await setLastSeen(code, 'ofp', 31_000);
    await forceDue(code, 'grace');
    game = (await readGame(code))!;
    expect(game.players[1].status).toBe('out');
  });
});

describe('audience join during a live game', () => {
  it('admits a spectator who sees the public view but no hand', async () => {
    const code = await newRoomCode('auh');
    const host = await connect(code, 'auh', { member: true });
    await host.act('addBot');
    await host.act('start');
    await host.waitState(playing);
    const watcher = await connect(code, 'auw');
    expect(await watcher.act('join', { name: 'Watcher', role: 'audience' })).toMatchObject({ ok: true });
    const state = await watcher.waitState();
    expect(state.pub?.turnId).toBeTruthy();
    expect(state.hand).toEqual([]);
    expect(state.seats.find((s) => s.id === 'auw')).toMatchObject({ isAudience: true, status: 'out' });
    expect((await readGame(code))!.players.some((p) => p.id === 'auw')).toBe(false);
  });
});
