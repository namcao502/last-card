// One Durable Object per room code: room records in SQLite-backed KV, presence = open hibernatable WebSockets.
import { DurableObject } from 'cloudflare:workers';
import { deckTotal, type RuleConfig } from '@last-card/engine';
import {
  clientMessageSchema, CLOSE_FORBIDDEN, CLOSE_UNAUTHORIZED,
  type LobbyRoom, type PresenceInfo, type RoomMeta, type SeatRow, type ServerMessage, type StateMessage,
} from '@last-card/protocol';
import { HttpError, verifyIdToken } from './auth';
import { DIRECTORY_NAME } from './directory';

/** Stored meta: the client-facing RoomMeta plus server-only fields. */
export interface RoomRecord extends RoomMeta { createdAt: number; isPublic: boolean; seatCounter: number }
export type SeatRecord = Omit<SeatRow, 'id'>;
export interface ParticipantRecord { playerEntries: number }
interface Attachment { uid: string | null }

export interface InitRoomArgs { code: string; hostId: string; hostName: string; config: RuleConfig; isPublic: boolean }

// Storage keys (ctx.storage.kv).
const K_META = 'meta';
const K_SEATS = 'seats';
const K_MEMBERS = 'members';
const K_PARTICIPANTS = 'participants';
const K_LAST_SEEN = 'lastSeen';

export class RoomDO extends DurableObject<Env> {
  private readonly kv: SyncKvStorage;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.kv = ctx.storage.kv;
  }

  private meta(): RoomRecord | undefined { return this.kv.get<RoomRecord>(K_META); }
  private seats(): Record<string, SeatRecord> { return this.kv.get<Record<string, SeatRecord>>(K_SEATS) ?? {}; }
  private members(): Record<string, true> { return this.kv.get<Record<string, true>>(K_MEMBERS) ?? {}; }

  /** Ports createRoom's writes: meta (seatCounter 1, host at seat 0), host member/participant/seat, lobby entry. */
  async init(args: InitRoomArgs): Promise<boolean> {
    if (this.meta()) return false;
    const { code, hostId, hostName, config, isPublic } = args;
    this.kv.put<RoomRecord>(K_META, {
      code, hostId, phase: 'lobby', maxPlayers: config.maxPlayers, createdAt: Date.now(), config, seatCounter: 1, isPublic,
    });
    this.kv.put(K_MEMBERS, { [hostId]: true });
    this.kv.put<Record<string, ParticipantRecord>>(K_PARTICIPANTS, { [hostId]: { playerEntries: 1 } });
    this.kv.put<Record<string, SeatRecord>>(K_SEATS, {
      [hostId]: { name: hostName, isBot: false, seatIndex: 0, isAudience: false, connected: true, handCount: 0, status: 'active', turn: false },
    });
    await this.syncLobby();
    return true;
  }

  /** Mirror of syncLobby: listed while public with a human player and not finished, otherwise removed. */
  private async syncLobby(): Promise<void> {
    const directory = this.env.DIRECTORY.getByName(DIRECTORY_NAME);
    const meta = this.meta();
    const seats = Object.values(this.seats());
    const players = seats.filter((s) => !s.isAudience).length;
    const hasHuman = seats.some((s) => !s.isBot);
    if (!meta || !meta.isPublic || players === 0 || !hasHuman || meta.phase === 'gameOver') {
      if (meta) await directory.removeLobby(meta.code);
      return;
    }
    const entry: LobbyRoom = {
      code: meta.code, hostId: meta.hostId, hostName: this.seats()[meta.hostId]?.name ?? 'Host', players,
      maxPlayers: meta.maxPlayers, phase: meta.phase, createdAt: meta.createdAt,
      deckTotal: deckTotal(meta.config.deck), startingHandSize: meta.config.startingHandSize,
    };
    await directory.upsertLobby(entry);
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade') !== 'websocket') return Response.json({ error: 'Expected a WebSocket' }, { status: 426 });
    if (!this.meta()) return Response.json({ error: 'Room not found' }, { status: 404 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ uid: null } satisfies Attachment);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    let data: unknown = null;
    try { data = typeof raw === 'string' ? JSON.parse(raw) : null; } catch { data = null; }
    const parsed = clientMessageSchema.safeParse(data);
    const uid = (ws.deserializeAttachment() as Attachment | null)?.uid ?? null;

    if (uid === null) {
      if (!parsed.success || parsed.data.type !== 'hello') { ws.close(CLOSE_UNAUTHORIZED, 'Say hello first'); return; }
      await this.hello(ws, parsed.data.token);
      return;
    }
    if (!parsed.success) {
      const id = (data as { id?: unknown } | null)?.id;
      if (typeof id === 'string') this.send(ws, { type: 'result', id, ok: false, error: 'Invalid message' });
      return;
    }
    if (parsed.data.type === 'hello') return; // already identified
    this.send(ws, { type: 'result', id: parsed.data.id, ok: false, error: 'Not implemented' });
  }

  private async hello(ws: WebSocket, token: string): Promise<void> {
    try {
      const { uid } = await verifyIdToken(token, this.env);
      ws.serializeAttachment({ uid } satisfies Attachment);
    } catch (err) {
      const forbidden = err instanceof HttpError && err.status === 403;
      ws.close(forbidden ? CLOSE_FORBIDDEN : CLOSE_UNAUTHORIZED, forbidden ? 'Sign in with Google to play' : 'Unauthorized');
      return;
    }
    this.broadcastState();
  }

  async webSocketClose(ws: WebSocket, code: number): Promise<void> {
    const uid = (ws.deserializeAttachment() as Attachment | null)?.uid ?? null;
    try { ws.close(code === 1005 ? 1000 : code, 'Closed'); } catch { /* already closed */ }
    if (uid === null) return;
    const lastSeen = this.kv.get<Record<string, number>>(K_LAST_SEEN) ?? {};
    this.kv.put(K_LAST_SEEN, { ...lastSeen, [uid]: Date.now() });
    this.broadcastState(ws);
  }

  /** Identified, still-open sockets, minus one that is closing. */
  private openSockets(exclude?: WebSocket): Array<{ ws: WebSocket; uid: string }> {
    return this.ctx.getWebSockets().flatMap((ws) => {
      const uid = (ws.deserializeAttachment() as Attachment | null)?.uid ?? null;
      return ws !== exclude && uid !== null && ws.readyState === WebSocket.OPEN ? [{ ws, uid }] : [];
    });
  }

  private presence(online: ReadonlySet<string>): Record<string, PresenceInfo> {
    const lastSeen = this.kv.get<Record<string, number>>(K_LAST_SEEN) ?? {};
    const now = Date.now();
    return Object.fromEntries(Object.keys(this.members()).map((uid) =>
      [uid, online.has(uid) ? { online: true, lastSeen: now } : { online: false, lastSeen: lastSeen[uid] ?? 0 }]));
  }

  /** Push a per-connection snapshot to every member socket. Non-members get nothing until they join. */
  private broadcastState(exclude?: WebSocket): void {
    const meta = this.meta();
    if (!meta) return;
    const sockets = this.openSockets(exclude);
    const members = this.members();
    const clientMeta: RoomMeta = {
      code: meta.code, hostId: meta.hostId, phase: meta.phase, maxPlayers: meta.maxPlayers, config: meta.config,
      ...(meta.paused !== undefined ? { paused: meta.paused } : {}),
    };
    const seats: SeatRow[] = Object.entries(this.seats()).map(([id, s]) => ({ id, ...s })).sort((a, b) => a.seatIndex - b.seatIndex);
    const presence = this.presence(new Set(sockets.map((s) => s.uid)));
    for (const { ws, uid } of sockets) {
      if (!members[uid]) continue;
      const state: StateMessage = {
        type: 'state', meta: clientMeta, seats, pub: null, presence, hand: [], drawnPlayableCardId: null, chatMuted: [], now: Date.now(),
      };
      this.send(ws, state);
    }
  }

  private send(ws: WebSocket, msg: ServerMessage): void {
    try { ws.send(JSON.stringify(msg)); } catch { /* socket went away; webSocketClose cleans up */ }
  }
}
