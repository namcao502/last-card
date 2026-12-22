import { DEFAULT_CONFIG } from '@last-card/engine';
import { listLobbies } from './realtime/api';
import { callAddBot, callCreateRoom, callJoinRoom, callStartGame } from './realtime/actions';
import { pickQuickRoom } from './lobby-pick';

/** A quick-play room: small enough to fill, bots in every free seat so a newcomer can take one over. */
export const QUICK_PLAY_SEATS = 4;

/**
 * Join the best open public room; when there is none (or it filled up meanwhile), open a public room
 * with bots and start at once. Returns the room code to navigate to.
 */
export async function quickPlay(name: string): Promise<string> {
  const code = pickQuickRoom(await listLobbies());
  if (code) {
    try {
      await callJoinRoom({ code, name, role: 'player' });
      return code;
    } catch {
      // Taken in the meantime: fall through to a new room.
    }
  }
  const created = await callCreateRoom({ name, config: { ...DEFAULT_CONFIG, maxPlayers: QUICK_PLAY_SEATS }, isPublic: true });
  for (let i = 1; i < QUICK_PLAY_SEATS; i++) await callAddBot({ roomId: created });
  await callStartGame({ roomId: created });
  return created;
}
