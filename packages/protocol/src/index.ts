// Wire protocol shared by the web client and the Cloudflare Worker (HTTP + room WebSocket).
import { z } from 'zod';
import type { Card, PublicView, ReasonCode, ReasonDetails, RuleConfig } from '@last-card/engine';
import { ACHIEVEMENT_IDS, type AchievementId } from './achievements';

export * from './achievements';

// ---- Client-facing state types (shared by client and Worker) ----------------------

export type RoomPhase = 'lobby' | 'playing' | 'duel' | 'bombResponse' | 'targetResponse' | 'gameOver';

export interface SeatRow {
  id: string; name: string; isBot: boolean; seatIndex: number; connected: boolean; handCount: number;
  status: 'active' | 'out'; turn: boolean; isAudience?: boolean;
  /** Google profile photo (googleusercontent.com https URL); absent for bots and players hiding it. */
  photoUrl?: string;
  /** The unlocked achievement the player shows next to their name. */
  badge?: AchievementId;
}
export interface RoomMeta {
  code: string; hostId: string; phase: RoomPhase; maxPlayers: number; config: RuleConfig; paused?: boolean;
  /** Listed in the public room browser. */
  isPublic: boolean;
  /** Players may join a game in progress (a full room's bot seat is taken over). */
  lateJoin: boolean;
  /**
   * Game over, for a viewer who played it: their leaderboard result, or 'notCounted' when the game had fewer
   * than two humans. Absent for spectators and before the game ends.
   */
  myResult?: 'won' | 'lost' | 'notCounted';
  /** Game over: what this game unlocked, by uid; absent when nobody unlocked anything. */
  unlocked?: Record<string, AchievementId[]>;
}
// Adds the server-set turn-timer deadline to the redacted public view.
/** `gameEndsAt`: when a timed game ends (RD24); null without a limit, while paused and after the game. */
export type PublicState = Omit<PublicView, 'players' | 'you'> & { turnDeadline?: number | null; gameEndsAt?: number | null; rev?: number };
export interface PresenceInfo { online: boolean; lastSeen: number }
export interface HandState {
  cards: Card[];
  drawnPlayableCardId: string | null; // a just-drawn card you may play, or keep by drawing again
}
export interface ChatMsg { id: string; uid: string; name: string; kind: 'text' | 'emote'; body: string; ts: number }
export interface Peek { targetId: string; cards: Card[] }
export interface LobbyRoom {
  code: string;
  hostId?: string;
  hostName: string;
  players: number;
  maxPlayers: number;
  createdAt: number;
  deckTotal: number;
  startingHandSize: number;
  /** Card colours in the deck (4 or 5). */
  colors?: number;
  phase?: 'lobby' | 'playing' | 'duel' | 'bombResponse' | 'targetResponse';
  /** Bot seats a joining human may take over. */
  bots?: number;
  lateJoin?: boolean;
}
/** One player's online record: finished games with at least two humans (bots-only wins do not count). */
export interface LeaderboardEntry { uid: string; name: string; photoUrl: string | null; games: number; wins: number; badge: AchievementId | null }

// ---- Error codes ------------------------------------------------------------------------------

/** Worker-side (non-engine) error codes; engine rejections use the engine's ReasonCode. */
export const WORKER_ERROR_CODES = [
  'notInRoom', 'muted', 'messageEmpty', 'chatRateLimit', 'messageNotFound', 'cannotReportOwn',
  'onlyHostMute', 'cannotMuteSelf', 'roomNotFound', 'onlyHostStart', 'onlyHostPause', 'onlyHostResume',
  'gameAlreadyStarted', 'needTwoPlayers', 'malformedMove', 'moveForSelfOnly', 'gamePaused', 'moveRejected',
  'noGameInProgress', 'rejoinLimit', 'spectatorLimit', 'roomFull', 'onlyHostAddBots', 'onlyHostRemoveBots',
  'noSuchBot', 'gameNotFinished', 'onlyHostDelete', 'rateLimited', 'invalidMessage', 'internalError',
  'signInFirst', 'signInGoogle', 'invalidJson', 'bodyNotObject', 'invalidInput', 'roomCodeUnavailable',
  'notFound', 'onlyHostSettings', 'lateJoinClosed', 'badgeLocked', 'knockedOut',
] as const;
export type WorkerErrorCode = (typeof WORKER_ERROR_CODES)[number];
export type ServerErrorCode = ReasonCode | WorkerErrorCode;

// ---- HTTP ------------------------------------------------------------------------------------

/** POST /api/rooms body. Fields stay loose on purpose: the server ports createRoom's lenient coercion. */
export const createRoomRequestSchema = z.object({
  name: z.unknown().optional(),
  isPublic: z.unknown().optional(),
  config: z.unknown().optional(),
});
export type CreateRoomRequest = z.infer<typeof createRoomRequestSchema>;
export interface CreateRoomResponse { code: string }
export type LobbiesResponse = LobbyRoom[];

/** Per-account preferences, synced across devices. Values the client does not know fall back to its defaults. */
export const TABLE_THEME_IDS = ['sunset', 'neon', 'tea'] as const;
export const CARD_BACK_IDS = ['classic', 'navy', 'forest', 'gold', 'royal', 'ember', 'midnight'] as const;
export const profileSchema = z.object({
  displayName: z.string().trim().min(1).max(20),
  avatar: z.enum(['photo', 'drawing']),
  tableTheme: z.enum(TABLE_THEME_IDS),
  cardBack: z.enum(CARD_BACK_IDS),
  sound: z.boolean(),
});
export type Profile = z.infer<typeof profileSchema>;
export type CardBackId = Profile['cardBack'];
/** GET /api/profile: null for an account that never saved one. */
export type ProfileResponse = Profile | null;
/** PUT /api/achievements/badge body; null shows no badge. */
export const badgeRequestSchema = z.object({ badge: z.enum(ACHIEVEMENT_IDS).nullable() });
export type LeaderboardResponse = LeaderboardEntry[];
/** GET /api/stats/me: the caller's record and 1-based rank (same order as the leaderboard), null before a counted game. */
export type MyStatsResponse = { entry: LeaderboardEntry; rank: number } | null;
export interface ErrorResponse { error: string; code?: ServerErrorCode; details?: ReasonDetails }

// ---- WebSocket: client -> server --------------------------------------------------------------

const empty = z.object({}).optional();
const uidArg = z.string().min(1).max(128);
// Checked by the server with parseMove so a bad move gets the 'Malformed move' reply.
const moveArg = z.unknown();

/** Every action and its args. `id` correlates the server's `result` reply. */
export const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('join'), args: z.object({ name: z.string().max(100).optional(), role: z.enum(['player', 'audience']).optional() }) }),
  z.object({ action: z.literal('addBot'), args: empty }),
  z.object({ action: z.literal('removeBot'), args: z.object({ botId: uidArg }) }),
  z.object({ action: z.literal('becomeAudience'), args: empty }),
  z.object({ action: z.literal('leave'), args: empty }),
  z.object({ action: z.literal('deleteRoom'), args: empty }),
  z.object({ action: z.literal('returnToLobby'), args: empty }),
  z.object({ action: z.literal('start'), args: empty }),
  z.object({ action: z.literal('move'), args: z.object({ move: moveArg }) }),
  z.object({ action: z.literal('pause'), args: empty }),
  z.object({ action: z.literal('resume'), args: empty }),
  z.object({ action: z.literal('chat'), args: z.object({ kind: z.enum(['text', 'emote']), body: z.string().min(1).max(280) }) }),
  z.object({ action: z.literal('report'), args: z.object({ messageId: z.string().min(1).max(64) }) }),
  z.object({ action: z.literal('updateRoomSettings'), args: z.object({ isPublic: z.boolean().optional(), lateJoin: z.boolean().optional() }) }),
  z.object({ action: z.literal('setChatMuted'), args: z.object({ uid: uidArg, muted: z.boolean() }) }),
]);
export type Action = z.infer<typeof actionSchema>;
export type ActionName = Action['action'];

export const helloMessageSchema = z.object({ type: z.literal('hello'), token: z.string().min(1).max(4096), hidePhoto: z.boolean().optional() });
export const actionMessageSchema = z.intersection(
  z.object({ type: z.literal('action'), id: z.string().min(1).max(64) }),
  actionSchema,
);
export const clientMessageSchema = z.union([helloMessageSchema, actionMessageSchema]);
export type HelloMessage = z.infer<typeof helloMessageSchema>;
export type ActionMessage = z.infer<typeof actionMessageSchema>;
export type ClientMessage = z.infer<typeof clientMessageSchema>;

// ---- WebSocket: server -> client --------------------------------------------------------------

/** Per-connection snapshot pushed after every change. `hand` is the receiver's own hand only. */
export interface StateMessage {
  type: 'state';
  meta: RoomMeta;
  seats: SeatRow[];               // sorted by seatIndex
  pub: PublicState | null;        // null outside a game
  presence: Record<string, PresenceInfo>;
  hand: Card[];
  drawnPlayableCardId: string | null;
  chatMuted: string[];            // muted uids
  now: number;                    // server clock, for turn-deadline skew
}
export interface ResultMessage {
  type: 'result'; id: string; ok: boolean; error?: string;
  code?: ServerErrorCode; details?: ReasonDetails;   // stable key for the client's translation
}
export interface PeekMessage extends Peek { type: 'peek' }
/** A player unlocked achievements during the game; sent once to everyone in the room. */
export interface UnlockedMessage { type: 'unlocked'; uid: string; ids: AchievementId[] }
/** First the last 50 messages, then one message per new chat line. */
export interface ChatMessage { type: 'chat'; messages: ChatMsg[] }
export type ServerMessage = StateMessage | ResultMessage | PeekMessage | ChatMessage | UnlockedMessage;

/** WebSocket close codes the server uses. */
export const CLOSE_UNAUTHORIZED = 4001; // no/invalid hello token, or a message before hello
export const CLOSE_FORBIDDEN = 4003;    // anonymous account
export const CLOSE_ROOM_DELETED = 4004; // room deleted (host delete, last human left, idle reap)
