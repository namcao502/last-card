// Room flow over the WebSocket: join, audience, caps, bots, becomeAudience.
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '@last-card/engine';
import { editGame, readGame } from './game-helpers';
import { connect, lobbyEntry, newRoomCode } from './helpers';

const twoSeatRoom = { name: 'Host', config: { ...DEFAULT_CONFIG, maxPlayers: 2 } };

describe('join', () => {
  it('seats a player at the next monotonic index and updates everyone and the lobby', async () => {
    const code = await newRoomCode('jh');
    const host = await connect(code, 'jh', { member: true });
    const p = await connect(code, 'jp');
    expect(await p.act('join', { name: 'Player Two With A Very Long Name' })).toMatchObject({ ok: true });
    const state = await p.waitState();
    expect(state.seats.map((s) => [s.id, s.seatIndex, s.name])).toEqual([['jh', 0, 'Host'], ['jp', 1, 'Player Two With A Ve']]);
    await host.waitState((s) => s.seats.length === 2);
    expect((await lobbyEntry(code))?.players).toBe(2);
  });

  it('is idempotent for a player already active', async () => {
    const code = await newRoomCode('ih');
    const p = await connect(code, 'ip');
    await p.act('join', { name: 'P' });
    expect(await p.act('join', { name: 'P' })).toMatchObject({ ok: true });
    expect((await p.waitState()).seats).toHaveLength(2);
  });

  it('rejects a player past maxPlayers but still admits an audience member', async () => {
    const code = await newRoomCode('ch', twoSeatRoom);
    await (await connect(code, 'c1')).act('join', { name: 'One' });
    const late = await connect(code, 'c2');
    expect(await late.act('join', { name: 'Two' })).toMatchObject({ ok: false, error: 'Room is full' });
    expect(await late.act('join', { name: 'Two', role: 'audience' })).toMatchObject({ ok: true });
    const seat = (await late.waitState()).seats.find((s) => s.id === 'c2');
    expect(seat).toMatchObject({ isAudience: true, status: 'out', seatIndex: 2 });
    expect((await lobbyEntry(code))?.players).toBe(2); // audience is not counted
  });

  it('caps the audience at 10', async () => {
    const code = await newRoomCode('ah');
    for (let i = 0; i < 10; i++) {
      expect(await (await connect(code, `aud${i}`)).act('join', { name: `A${i}`, role: 'audience' })).toMatchObject({ ok: true });
    }
    const extra = await connect(code, 'aud10');
    expect(await extra.act('join', { role: 'audience' })).toMatchObject({ ok: false, error: 'Spectator limit reached' });
  });

  it('allows one comeback, then rejects with Re-join limit reached', async () => {
    const code = await newRoomCode('rh');
    const p = await connect(code, 'rp');
    expect(await p.act('join', { name: 'P' })).toMatchObject({ ok: true });
    expect(await p.act('leave')).toMatchObject({ ok: true });
    expect(await p.act('join', { name: 'P' })).toMatchObject({ ok: true });
    expect(await p.act('leave')).toMatchObject({ ok: true });
    expect(await p.act('join', { name: 'P' })).toMatchObject({ ok: false, error: 'Re-join limit reached' });
  });

  it('keeps a private room out of the lobby list after joins', async () => {
    const code = await newRoomCode('ph', { name: 'Host', isPublic: false });
    await (await connect(code, 'pp')).act('join', { name: 'P' });
    expect(await lobbyEntry(code)).toBeUndefined();
  });

  it('rejects malformed args and non-member actions', async () => {
    const code = await newRoomCode('mh');
    const c = await connect(code, 'mx');
    expect(await c.act('removeBot', {})).toMatchObject({ ok: false, error: 'Invalid message' });
    expect(await c.act('becomeAudience')).toMatchObject({ ok: false, error: 'You are not in this room' });
  });
});

describe('bots', () => {
  it('lets only the host add and remove bots, in the lobby, within maxPlayers', async () => {
    const code = await newRoomCode('bh', twoSeatRoom);
    const host = await connect(code, 'bh', { member: true });
    const guest = await connect(code, 'bg');
    expect(await guest.act('addBot')).toMatchObject({ ok: false, error: 'Only the host may add bots' });
    expect(await host.act('addBot')).toMatchObject({ ok: true });
    const bot = (await host.waitState((s) => s.seats.length === 2)).seats[1];
    expect(bot).toMatchObject({ id: 'bot_1', name: 'Bot Rex', isBot: true, seatIndex: 1, status: 'active' });
    expect(await host.act('addBot')).toMatchObject({ ok: false, error: 'Room is full' });
    expect(await guest.act('removeBot', { botId: 'bot_1' })).toMatchObject({ ok: false, error: 'Only the host may remove bots' });
    expect(await host.act('removeBot', { botId: 'jh' })).toMatchObject({ ok: false, error: 'No such bot' });
    expect(await host.act('removeBot', { botId: 'bot_1' })).toMatchObject({ ok: true });
    expect((await host.waitState((s) => s.seats.length === 1)).seats[0].id).toBe('bh');
  });
});

describe('becomeAudience', () => {
  it('moves a player to the audience and drops them from the lobby player count', async () => {
    const code = await newRoomCode('xh');
    const p = await connect(code, 'xp');
    await p.act('join', { name: 'P' });
    expect((await lobbyEntry(code))?.players).toBe(2);
    expect(await p.act('becomeAudience')).toMatchObject({ ok: true });
    const seat = (await p.waitState((s) => s.seats.some((x) => x.id === 'xp' && x.isAudience === true))).seats.find((x) => x.id === 'xp');
    expect(seat).toMatchObject({ status: 'out', turn: false });
    expect((await lobbyEntry(code))?.players).toBe(1);
  });
});

describe('seat photo', () => {
  const photo = 'https://lh3.googleusercontent.com/a/x=s96-c';
  const seatOf = (state: { seats: Array<{ id: string; photoUrl?: string }> }, id: string) => state.seats.find((s) => s.id === id);

  it('join_StoresPhotoUrlFromContext', async () => {
    const code = await newRoomCode('ph1');
    const p = await connect(code, 'pp1', { picture: photo });
    await p.act('join', { name: 'P' });
    expect(seatOf(await p.waitState(), 'pp1')?.photoUrl).toBe(photo);
  });

  it('join_OmitsPhotoUrlWhenNull', async () => {
    const code = await newRoomCode('ph2');
    const p = await connect(code, 'pp2', { picture: photo, hidePhoto: true });
    await p.act('join', { name: 'P' });
    const seat = seatOf(await p.waitState(), 'pp2');
    expect(seat).toBeDefined();
    expect(seat && 'photoUrl' in seat).toBe(false);
  });

  it('hello_UpdatesExistingSeatPhoto', async () => {
    const code = await newRoomCode('ph3');
    const host = await connect(code, 'ph3', { member: true, picture: photo });
    expect(seatOf(await host.waitState((s) => seatOf(s, 'ph3')?.photoUrl === photo), 'ph3')?.photoUrl).toBe(photo);
  });

  it('hello_HidePhotoClearsSeatPhoto', async () => {
    const code = await newRoomCode('ph4');
    await connect(code, 'ph4', { member: true, picture: photo });
    const again = await connect(code, 'ph4', { member: true, picture: photo, hidePhoto: true });
    const state = await again.waitState((s) => seatOf(s, 'ph4')?.photoUrl === undefined);
    expect(seatOf(state, 'ph4')).toBeDefined();
  });
});

describe('joining a live game again', () => {
  it('a knocked-out player may only watch until the next game', async () => {
    const code = await newRoomCode('koh');
    const host = await connect(code, 'koh', { member: true });
    const p = await connect(code, 'kop');
    const third = await connect(code, 'kot');
    await p.act('join', { name: 'P' });
    await third.act('join', { name: 'T' });
    await host.act('start');
    await host.waitState((s) => s.meta.phase === 'playing');
    await editGame(code, (g) => ({ ...g, players: g.players.map((x) => (x.id === 'kop' ? { ...x, status: 'out', knockedOut: true, hand: [] } : x)) }));
    // Leaving and coming back does not get around it, and the refusal costs no comeback.
    expect(await p.act('leave')).toMatchObject({ ok: true });
    expect(await p.act('join', { name: 'P' })).toMatchObject({ ok: false, code: 'knockedOut' });
    expect(await p.act('join', { name: 'P', role: 'audience' })).toMatchObject({ ok: true });
    expect(await p.act('join', { name: 'P' })).toMatchObject({ ok: false, code: 'knockedOut' });
    await third.act('becomeAudience'); // the game ends
    await host.waitState((s) => s.meta.phase === 'gameOver');
    expect(await host.act('returnToLobby')).toMatchObject({ ok: true });
    expect(await p.act('join', { name: 'P' })).toMatchObject({ ok: true });
  });

  it('a player who left comes back once in a bot seat, not twice', async () => {
    const code = await newRoomCode('tbh', { name: 'Host', config: { ...DEFAULT_CONFIG, maxPlayers: 3 } });
    const host = await connect(code, 'tbh', { member: true });
    const p = await connect(code, 'tbp');
    await p.act('join', { name: 'P' });
    await host.act('addBot');
    await host.act('start');
    await host.waitState((s) => s.meta.phase === 'playing');
    await p.act('leave');
    await (await connect(code, 'tbx')).act('join', { name: 'X' }); // takes the free seat: the room is full again
    expect(await p.act('join', { name: 'P' })).toMatchObject({ ok: true });
    const ids = (await readGame(code))!.players.map((x) => x.id);
    expect([...ids].sort()).toEqual(['tbh', 'tbp', 'tbx']);
  });
});
