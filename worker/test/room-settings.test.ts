// Room settings (public / late join) and a joining human taking over a full room's bot seat.
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '@last-card/engine';
import { connect, lobbyEntry, newRoomCode } from './helpers';
import { readGame } from './game-helpers';

const live = (s: { meta: { phase: string } }) => s.meta.phase === 'playing';

describe('updateRoomSettings', () => {
  it('is host-only and hides a private room from the browser', async () => {
    const code = await newRoomCode('rsHost', { name: 'Host', isPublic: true });
    const host = await connect(code, 'rsHost', { member: true });
    const guest = await connect(code, 'rsGuest');
    await guest.act('join', { name: 'Guest' });
    expect(await guest.act('updateRoomSettings', { isPublic: false })).toMatchObject({ ok: false, code: 'onlyHostSettings' });
    expect((await lobbyEntry(code))?.lateJoin).toBe(true);
    expect(await host.act('updateRoomSettings', { isPublic: false })).toMatchObject({ ok: true });
    const state = await host.waitState((s) => s.meta.isPublic === false);
    expect(state.meta.lateJoin).toBe(true);
    expect(await lobbyEntry(code)).toBeUndefined();
  });

  it('late join off: a newcomer cannot play a game in progress but may watch', async () => {
    const code = await newRoomCode('ljHost');
    const host = await connect(code, 'ljHost', { member: true });
    await host.act('addBot');
    await host.act('updateRoomSettings', { lateJoin: false });
    await host.act('start');
    await host.waitState(live);
    const late = await connect(code, 'ljLate');
    expect(await late.act('join', { name: 'Late' })).toMatchObject({ ok: false, code: 'lateJoinClosed' });
    expect(await late.act('join', { name: 'Late', role: 'audience' })).toMatchObject({ ok: true });
  });
});

describe('bot takeover', () => {
  it('a human joining a full room mid-game takes the bot seat and its hand', async () => {
    const code = await newRoomCode('toHost', { name: 'Host', config: { ...DEFAULT_CONFIG, maxPlayers: 2 } });
    const host = await connect(code, 'toHost', { member: true });
    await host.act('addBot');
    expect((await lobbyEntry(code))?.bots).toBe(1);
    await host.act('start');
    const before = await host.waitState(live);
    const botId = before.seats.find((s) => s.isBot)!.id;
    const botHand = (await readGame(code))!.players.find((p) => p.id === botId)!.hand;

    const gil = await connect(code, 'toGil');
    expect(await gil.act('join', { name: 'Gil' })).toMatchObject({ ok: true });
    const state = await gil.waitState((s) => s.seats.some((x) => x.id === 'toGil'));
    expect(state.seats.map((s) => s.id).sort()).toEqual(['toGil', 'toHost']);
    expect(state.hand).toEqual(botHand);
    expect((await readGame(code))!.players.some((p) => p.isBot)).toBe(false);
  });

  it('a full room with no bot stays full', async () => {
    const code = await newRoomCode('tfHost', { name: 'Host', config: { ...DEFAULT_CONFIG, maxPlayers: 2 } });
    await connect(code, 'tfHost', { member: true });
    const a = await connect(code, 'tfA');
    await a.act('join', { name: 'A' });
    const b = await connect(code, 'tfB');
    expect(await b.act('join', { name: 'B' })).toMatchObject({ ok: false, code: 'roomFull' });
  });
});

describe('five colours', () => {
  it('a room keeps the option, deals purple cards and says so in the browser', async () => {
    const code = await newRoomCode('fcHost', { name: 'Hana', isPublic: true, config: { ...DEFAULT_CONFIG, colors: 5 } });
    const host = await connect(code, 'fcHost', { member: true });
    expect((await host.waitState()).meta.config.colors).toBe(5);
    expect(await lobbyEntry(code)).toMatchObject({ colors: 5, deckTotal: 211 });
    await host.act('addBot');
    await host.act('start');
    await host.waitState(live);
    const game = (await readGame(code))!;
    expect([...game.drawPile, ...game.discardPile, ...game.players.flatMap((p) => p.hand)].filter((c) => c.color === 'purple')).toHaveLength(31);
  });
});
