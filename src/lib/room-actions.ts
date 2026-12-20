import type { Move, RuleConfig } from '@last-card/engine';
import { withLoading } from './loading/loading-store';
import { createRoom } from './realtime/api';
import { withConnection } from './realtime/useRoomConnection';
import type { ActionArgs } from './realtime/client';
import type { ActionName } from '@last-card/protocol';

// Thin wrappers over the room WebSocket / HTTP API. The `{ data }` result envelope and the
// `roomId` argument (the room code) are the old callable shapes, kept so call sites did not change.
// Navigation actions (create/join/start/leave) drive the global loading overlay; frequent in-game
// ones (move, pause/resume) do not, as they already have local busy feedback.

interface Result<T> { data: T }
const wrap = <T>(data: T): Result<T> => ({ data });

function roomAction<K extends ActionName>(name: K, roomId: string, args?: ActionArgs<K>): Promise<void> {
  return withConnection(roomId, (conn) => conn.action(name, args));
}
const navAction = <K extends ActionName>(name: K, roomId: string, args?: ActionArgs<K>): Promise<void> =>
  withLoading(() => roomAction(name, roomId, args));

export const callCreateRoom = (data: { name: string; config: RuleConfig; isPublic: boolean }): Promise<Result<{ roomId: string; code: string }>> =>
  withLoading(async () => {
    const { code } = await createRoom(data);
    return wrap({ roomId: code, code });
  });
export const callJoinRoom = async (data: { code: string; name: string; role: 'player' | 'audience' }): Promise<Result<{ roomId: string }>> => {
  await navAction('join', data.code, { name: data.name, role: data.role });
  return wrap({ roomId: data.code });
};
export const callAddBot = (data: { roomId: string }): Promise<void> => navAction('addBot', data.roomId);
export const callRemoveBot = (data: { roomId: string; botId: string }): Promise<void> => navAction('removeBot', data.roomId, { botId: data.botId });
export const callLeaveRoom = (data: { roomId: string }): Promise<void> => navAction('leave', data.roomId);
export const callDeleteRoom = (data: { roomId: string }): Promise<void> => navAction('deleteRoom', data.roomId);
export const callReturnToLobby = (data: { roomId: string }): Promise<void> => navAction('returnToLobby', data.roomId);
export const callStartGame = (data: { roomId: string }): Promise<void> => navAction('start', data.roomId);

export const callBecomeAudience = (data: { roomId: string }): Promise<void> => roomAction('becomeAudience', data.roomId);
export const callPauseGame = (data: { roomId: string }): Promise<void> => roomAction('pause', data.roomId);
export const callResumeGame = (data: { roomId: string }): Promise<void> => roomAction('resume', data.roomId);
export const callSubmitMove = (data: { roomId: string; move: Move }): Promise<void> => roomAction('move', data.roomId, { move: data.move });
