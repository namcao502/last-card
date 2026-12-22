import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LobbyRoom } from '@last-card/protocol';

const api = vi.hoisted(() => ({ listLobbies: vi.fn() }));
const actions = vi.hoisted(() => ({ callJoinRoom: vi.fn(), callCreateRoom: vi.fn(), callAddBot: vi.fn(), callStartGame: vi.fn() }));
vi.mock('./realtime/api', () => api);
vi.mock('./realtime/actions', () => actions);

const { quickPlay, QUICK_PLAY_SEATS } = await import('./quick-play');

const lobby = (code: string): LobbyRoom => ({ code, hostName: 'H', players: 1, maxPlayers: 4, createdAt: 1, deckTotal: 100, startingHandSize: 7, phase: 'lobby', bots: 0 });

describe('quickPlay', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    actions.callCreateRoom.mockResolvedValue('NEW1');
  });

  it('quickPlay_OpenRoom_JoinsIt', async () => {
    api.listLobbies.mockResolvedValue([lobby('OPEN')]);
    actions.callJoinRoom.mockResolvedValue(undefined);
    expect(await quickPlay('Ann')).toBe('OPEN');
    expect(actions.callJoinRoom).toHaveBeenCalledWith({ code: 'OPEN', name: 'Ann', role: 'player' });
    expect(actions.callCreateRoom).not.toHaveBeenCalled();
  });

  it('quickPlay_NoRoom_CreatesPublicRoomWithBotsAndStarts', async () => {
    api.listLobbies.mockResolvedValue([]);
    expect(await quickPlay('Ann')).toBe('NEW1');
    expect(actions.callCreateRoom.mock.calls[0][0]).toMatchObject({ name: 'Ann', isPublic: true, config: { maxPlayers: QUICK_PLAY_SEATS } });
    expect(actions.callAddBot).toHaveBeenCalledTimes(QUICK_PLAY_SEATS - 1);
    expect(actions.callStartGame).toHaveBeenCalledWith({ roomId: 'NEW1' });
  });

  it('quickPlay_JoinRace_FallsBackToNewRoom', async () => {
    api.listLobbies.mockResolvedValue([lobby('GONE')]);
    actions.callJoinRoom.mockRejectedValue(new Error('Room is full'));
    expect(await quickPlay('Ann')).toBe('NEW1');
  });
});
