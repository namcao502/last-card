import { describe, expect, it } from 'vitest';
import type { LobbyRoom } from '@last-card/protocol';
import { canJoinAsPlayer, pickQuickRoom } from './lobby-pick';

const room = (code: string, over: Partial<LobbyRoom> = {}): LobbyRoom => ({
  code, hostName: 'H', players: 2, maxPlayers: 4, createdAt: 1, deckTotal: 100, startingHandSize: 7, phase: 'lobby', bots: 0, ...over,
});

describe('canJoinAsPlayer', () => {
  it('canJoinAsPlayer_FullWithBot_TakesOverSeat', () => {
    expect(canJoinAsPlayer(room('A', { players: 4, bots: 1 }))).toBe(true);
    expect(canJoinAsPlayer(room('A', { players: 4, bots: 0 }))).toBe(false);
  });
  it('canJoinAsPlayer_InGameLateJoinOff_False', () => {
    expect(canJoinAsPlayer(room('A', { phase: 'playing', lateJoin: false }))).toBe(false);
    expect(canJoinAsPlayer(room('A', { phase: 'playing', lateJoin: true }))).toBe(true);
  });
});

describe('pickQuickRoom', () => {
  it('pickQuickRoom_NoRooms_Null', () => {
    expect(pickQuickRoom([])).toBeNull();
    expect(pickQuickRoom([room('A', { players: 4 })])).toBeNull();
  });
  it('pickQuickRoom_PrefersLobbyThenMostHumans', () => {
    const rooms = [
      room('GAME', { phase: 'playing', players: 4, bots: 3, lateJoin: true }),
      room('LOW', { players: 2, bots: 1 }),
      room('HIGH', { players: 3, bots: 0 }),
    ];
    expect(pickQuickRoom(rooms)).toBe('HIGH');
    expect(pickQuickRoom([rooms[0]])).toBe('GAME');
  });
});
