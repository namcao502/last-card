import type { Move, RuleConfig } from '@last-card/engine';
import { withLoading } from '../loading/loading-store';
import { createRoom } from './api';
import { withConnection } from './useRoomConnection';
import type { ActionArgs } from './client';
import type { ActionName } from '@last-card/protocol';

// Thin wrappers over the room WebSocket / HTTP API; `roomId` is the room code.
// Navigation actions (create/join/start/leave) drive the global loading overlay; frequent in-game
// ones (move, pause/resume) do not, as they already have local busy feedback.

function roomAction<K extends ActionName>(name: K, roomId: string, args?: ActionArgs<K>): Promise<void> {
  return withConnection(roomId, (conn) => conn.action(name, args));
}
const navAction = <K extends ActionName>(name: K, roomId: string, args?: ActionArgs<K>): Promise<void> =>
  withLoading(() => roomAction(name, roomId, args));

/** Creates a room and returns its code. */
export const callCreateRoom = async (data: { name: string; config: RuleConfig; isPublic: boolean }): Promise<string> =>
  (await withLoading(() => createRoom(data))).code;
export const callJoinRoom = (data: { code: string; name: string; role: 'player' | 'audience' }): Promise<void> =>
  navAction('join', data.code, { name: data.name, role: data.role });
export const callAddBot = (data: { roomId: string }): Promise<void> => navAction('addBot', data.roomId);
export const callRemoveBot = (data: { roomId: string; botId: string }): Promise<void> => navAction('removeBot', data.roomId, { botId: data.botId });
export const callLeaveRoom = (data: { roomId: string }): Promise<void> => navAction('leave', data.roomId);
export const callDeleteRoom = (data: { roomId: string }): Promise<void> => navAction('deleteRoom', data.roomId);
export const callReturnToLobby = (data: { roomId: string }): Promise<void> => navAction('returnToLobby', data.roomId);
export const callStartGame = (data: { roomId: string }): Promise<void> => navAction('start', data.roomId);

export const callUpdateRoomSettings = ({ roomId, ...args }: { roomId: string; isPublic?: boolean; lateJoin?: boolean }): Promise<void> =>
  roomAction('updateRoomSettings', roomId, args);
export const callBecomeAudience = (data: { roomId: string }): Promise<void> => roomAction('becomeAudience', data.roomId);
export const callPauseGame = (data: { roomId: string }): Promise<void> => roomAction('pause', data.roomId);
export const callResumeGame = (data: { roomId: string }): Promise<void> => roomAction('resume', data.roomId);
export const callSubmitMove = (data: { roomId: string; move: Move }): Promise<void> => roomAction('move', data.roomId, { move: data.move });
