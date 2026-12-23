// Game results for the leaderboard: which humans played a finished game and who won.
import type { GameState } from '@last-card/engine';
import type { GameFacts } from './achievements';
import type { SeatRecord } from './room-store';

export interface GameResultRow { uid: string; name: string; photoUrl: string | null; won: boolean }
/** A result row as the directory records it, with what the game adds to the player's achievements. */
export interface RecordedGameRow extends GameResultRow { facts: GameFacts }

/** Fewer humans than this and the game is not counted (no farming wins against bots). */
export const MIN_HUMANS_FOR_STATS = 2;

/** The human rows of a finished game, or null when it is not finished or does not count. */
export function gameResults(game: GameState, seats: Record<string, SeatRecord>): GameResultRow[] | null {
  if (game.phase !== 'gameOver') return null;
  const humans = game.players.filter((p) => !p.isBot);
  if (humans.length < MIN_HUMANS_FOR_STATS) return null;
  return humans.map((p) => ({ uid: p.id, name: p.name, photoUrl: seats[p.id]?.photoUrl ?? null, won: p.id === game.winnerId }));
}
