// Leaderboard: a finished game with two humans is counted once per player; bot-only games are not.
import { describe, expect, it } from 'vitest';
import type { LeaderboardEntry, MyStatsResponse } from '@last-card/protocol';
import { api, connect, emulatorToken, newRoomCode } from './helpers';

async function board(): Promise<LeaderboardEntry[]> {
  const res = await api('/api/leaderboard', { token: emulatorToken({ sub: 'viewer', provider: 'anonymous' }) });
  expect(res.status).toBe(200);
  return res.json<LeaderboardEntry[]>();
}

describe('GET /api/leaderboard', () => {
  it('requires a token', async () => {
    expect((await api('/api/leaderboard')).status).toBe(401);
  });

  it('records a finished two-human game once, winner first', async () => {
    const code = await newRoomCode('lbHost', { name: 'Hana' });
    const host = await connect(code, 'lbHost', { member: true, picture: 'https://lh3.googleusercontent.com/a/h=s96-c' });
    const guest = await connect(code, 'lbGuest');
    await guest.act('join', { name: 'Gil' });
    expect(await host.act('start')).toMatchObject({ ok: true });
    // The guest forfeits by stepping out: the host is the last active player and wins.
    expect(await guest.act('becomeAudience')).toMatchObject({ ok: true });
    expect((await host.waitState((s) => s.meta.phase === 'gameOver')).meta.myResult).toBe('won');
    // A later change in the same finished game must not count it again.
    await host.act('chat', { kind: 'text', body: 'gg' });

    const me = async (uid: string) => (await api('/api/stats/me', { token: emulatorToken({ sub: uid }) })).json<MyStatsResponse>();
    const hostStats = await me('lbHost');
    const guestStats = await me('lbGuest');
    expect(hostStats?.entry).toMatchObject({ games: 1, wins: 1 });
    expect(guestStats?.entry).toMatchObject({ games: 1, wins: 0 });
    expect(hostStats!.rank).toBeLessThan(guestStats!.rank);
    expect(await me('lbNobody')).toBeNull();

    const rows = (await board()).filter((r) => r.uid.startsWith('lb'));
    expect(rows).toEqual([
      { uid: 'lbHost', name: 'Hana', photoUrl: 'https://lh3.googleusercontent.com/a/h=s96-c', games: 1, wins: 1, badge: null },
      { uid: 'lbGuest', name: 'Gil', photoUrl: null, games: 1, wins: 0, badge: null },
    ]);
  });

  it('does not count a game against bots only', async () => {
    const code = await newRoomCode('lbSolo', { name: 'Solo' });
    const host = await connect(code, 'lbSolo', { member: true });
    await host.act('addBot');
    expect(await host.act('start')).toMatchObject({ ok: true });
    expect(await host.act('becomeAudience')).toMatchObject({ ok: true });
    expect((await host.waitState((s) => s.meta.phase === 'gameOver')).meta.myResult).toBe('notCounted');
    expect((await board()).some((r) => r.uid === 'lbSolo')).toBe(false);
  });
});
