// Server-driven turns: bots, turn deadline, offline skip / forfeit, audience join mid-game.
import { describe, expect, it, vi } from 'vitest';
import { activeId, DEFAULT_CONFIG, WIN_TEXT } from '@last-card/engine';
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

describe('hand limit', () => {
  /** `host` holds 25 cards in a room with that limit, then draws one more. */
  const goOver = async (host: string, secondChance: boolean) => {
    const code = await newRoomCode(host, { name: 'Host', config: { ...DEFAULT_CONFIG, maxHand: 25 } });
    const client = await connect(code, host, { member: true });
    await client.act('addBot');
    await client.act('addBot');
    await client.act('start');
    expect((await client.waitState(playing)).meta.config.maxHand).toBe(25);
    await editGame(code, (g) => {
      const mine = g.drawPile.slice(0, 25);
      return { ...g, drawPile: g.drawPile.slice(25), turnIndex: g.players.findIndex((p) => p.id === host),
        players: g.players.map((p) => (p.id === host ? { ...p, secondChance, hand: mine } : p)) };
    });
    expect(await client.act('move', { move: { type: 'draw', playerId: host } })).toMatchObject({ ok: true });
    return (await readGame(code))!.players.find((p) => p.id === host)!;
  };

  it('a room made with 25 knocks out a player who goes over it', async () => {
    expect(await goOver('hlh', false)).toMatchObject({ status: 'out', knockedOut: true });
  });

  it('before their first card they get a new hand instead', async () => {
    const me = await goOver('hls', true);
    expect(me.status).toBe('active');
    expect(me.hand).toHaveLength(DEFAULT_CONFIG.startingHandSize);
  });
});

describe('swap response', () => {
  const askedToSwap = async (host: string) => {
    const code = await newRoomCode(host, { name: 'Host' });
    const client = await connect(code, host, { member: true });
    await client.act('addBot');
    await client.act('start');
    await client.waitState(playing);
    await editGame(code, (g) => {
      const bot = g.players.find((p) => p.isBot)!;
      const card = (id: string, kind: 'shield' | 'number') => ({ id, kind, color: kind === 'shield' ? 'black' as const : 'red' as const, value: kind === 'shield' ? null : 1 });
      return { ...g, phase: 'targetResponse', turnIndex: g.players.indexOf(bot), targetResponse: { kind: 'swap', actorId: bot.id, targetId: host },
        players: g.players.map((p) => ({ ...p, hand: p.isBot ? [card('b1', 'number')] : [card('s1', 'shield'), card('m1', 'number')] })) };
    });
    return { code, client };
  };

  it('the target may block it', async () => {
    const { code, client } = await askedToSwap('swh');
    expect(await client.act('move', { move: { type: 'shield', playerId: 'swh' } })).toMatchObject({ ok: true });
    const game = (await readGame(code))!;
    expect(game.phase).toBe('playing');
    expect(game.players.find((p) => p.id === 'swh')!.hand.map((c) => c.id)).toEqual(['m1']);
  });

  it('a target who runs out of time accepts it', async () => {
    const { code } = await askedToSwap('swt');
    await forceDue(code, 'turn');
    const game = (await readGame(code))!;
    expect(game.phase).toBe('playing');
    expect(game.players.find((p) => p.id === 'swt')!.hand.map((c) => c.id)).toEqual(['b1']);
  });
});

describe('time limit', () => {
  const timedRoom = async (host: string, timeLimitMin: number) => {
    const code = await newRoomCode(host, { name: 'Host', config: { ...DEFAULT_CONFIG, timeLimitMin } });
    const client = await connect(code, host, { member: true });
    await client.act('addBot');
    await client.act('start');
    return { code, client, state: await client.waitState(playing) };
  };

  it('ends the game on the fewest cards when the clock runs out', async () => {
    const { code, client, state } = await timedRoom('tlh', 10);
    expect(state.pub?.gameEndsAt).toBeGreaterThan(state.now + 9 * 60_000);
    expect((await readDue(code)).clock).toBe(state.pub?.gameEndsAt);
    await editGame(code, (g) => ({ ...g, players: g.players.map((p) => (p.id === 'tlh' ? { ...p, hand: p.hand.slice(0, 2) } : p)) }));
    await forceDue(code, 'clock');
    const over = await client.waitState((s) => s.meta.phase === 'gameOver');
    expect(over.pub).toMatchObject({ winnerId: 'tlh', gameEndsAt: null });
    expect(over.pub?.log.at(-1)?.text).toBe(WIN_TEXT.timeUp);
    expect((await readDue(code)).clock).toBeUndefined();
  });

  it('stands still while paused', async () => {
    const { code, client } = await timedRoom('tph', 10);
    await client.act('pause');
    const paused = await client.waitState((s) => s.meta.paused === true);
    expect(paused.pub?.gameEndsAt).toBeNull();
    expect((await readDue(code)).clock).toBeUndefined();
    await client.act('resume');
    const resumed = await client.waitState((s) => s.meta.paused === false && s.pub?.gameEndsAt != null);
    expect(resumed.pub!.gameEndsAt! - resumed.now).toBeGreaterThan(9 * 60_000);
  });

  it('is absent without a limit', async () => {
    const { code, state } = await timedRoom('tnh', 0);
    expect(state.pub?.gameEndsAt).toBeNull();
    expect((await readDue(code)).clock).toBeUndefined();
  });
});
