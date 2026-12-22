import type { LobbyRoom } from '@last-card/protocol';

/** A seat is free, or a bot's seat can be taken over (the server swaps the newcomer in). */
function hasSeat(r: LobbyRoom): boolean {
  return r.players < r.maxPlayers || (r.bots ?? 0) > 0;
}

/** True when joining as a player can succeed: a seat is free, and a game in progress still takes players. */
export function canJoinAsPlayer(r: LobbyRoom): boolean {
  const inGame = r.phase !== undefined && r.phase !== 'lobby';
  return hasSeat(r) && (!inGame || r.lateJoin !== false);
}

const humans = (r: LobbyRoom): number => r.players - (r.bots ?? 0);

/**
 * Quick play: the room a newcomer should land in, or null to start a new one.
 * Lobbies first (a game is about to start), then games in progress; more people waiting wins.
 */
export function pickQuickRoom(rooms: readonly LobbyRoom[]): string | null {
  const open = rooms.filter(canJoinAsPlayer);
  const rank = (r: LobbyRoom): number => (r.phase === undefined || r.phase === 'lobby' ? 1000 : 0) + humans(r);
  const best = [...open].sort((a, b) => rank(b) - rank(a) || b.createdAt - a.createdAt)[0];
  return best?.code ?? null;
}
