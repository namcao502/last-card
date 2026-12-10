// One Durable Object per room code: room records in SQLite-backed KV, presence = open hibernatable WebSockets.
import { DurableObject } from 'cloudflare:workers';
import { deckTotal, type RuleConfig } from '@last-card/engine';
import {
  clientMessageSchema, CLOSE_FORBIDDEN, CLOSE_ROOM_DELETED, CLOSE_UNAUTHORIZED,
  type ActionMessage, type LobbyRoom, type PresenceInfo, type RoomMeta, type SeatRow, type ServerMessage, type StateMessage,
} from '@last-card/protocol';
import { HttpError, verifyIdToken } from './auth';
import { DIRECTORY_NAME } from './directory';
import { isAbandoned, nextIdleCheck, ROOM_IDLE_MS } from './lifecycle';
import { consumeRate, RATE_LIMIT_TABLE_SQL } from './ratelimit';
import { ACTION_RATE_KEYS, ActionError, runAction, type ActionOutcome } from './room-actions';
import { RoomStore, type DueTimes } from './room-store';

export type { RoomRecord, SeatRecord, ParticipantRecord } from './room-store';

interface Attachment { uid: string | null }
export interface InitRoomArgs { code: string; hostId: string; hostName: string; config: RuleConfig; isPublic: boolean }

/** Alarm purposes and their handlers' names; Task 4 adds more (bot move, turn deadline, disconnect grace). */
type DuePurpose = 'idle';

export class RoomDO extends DurableObject<Env> {
  private readonly store: RoomStore;
  // A hello still verifying (remote JWKS fetch); later messages on that socket wait for it.
  private readonly helloInFlight = new Map<WebSocket, Promise<void>>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.store = new RoomStore(ctx.storage.kv);
    ctx.storage.sql.exec(RATE_LIMIT_TABLE_SQL);
  }

  /** Ports createRoom's writes: meta (seatCounter 1, host at seat 0), host member/participant/seat, lobby entry. */
  async init(args: InitRoomArgs): Promise<boolean> {
    if (this.store.meta()) return false;
    const { code, hostId, hostName, config, isPublic } = args;
    const createdAt = Date.now();
    // Re-run: a reused code lands on a DO whose deleteAll() dropped the table.
    this.ctx.storage.sql.exec(RATE_LIMIT_TABLE_SQL);
    this.store.putMeta({ code, hostId, phase: 'lobby', maxPlayers: config.maxPlayers, createdAt, config, seatCounter: 1, isPublic });
    this.store.putMembers({ [hostId]: true });
    this.store.putParticipants({ [hostId]: { playerEntries: 1 } });
    this.store.putSeats({
      [hostId]: { name: hostName, isBot: false, seatIndex: 0, isAudience: false, connected: true, handCount: 0, status: 'active', turn: false },
    });
    // A room nobody ever connects to is reaped too.
    await this.setDue('idle', createdAt + ROOM_IDLE_MS + 1);
    await this.syncLobby();
    return true;
  }

  /** Mirror of syncLobby: listed while public with a human player and not finished, otherwise removed. */
  private async syncLobby(): Promise<void> {
    const directory = this.env.DIRECTORY.getByName(DIRECTORY_NAME);
    const meta = this.store.meta();
    const seatMap = this.store.seats();
    const seats = Object.values(seatMap);
    const players = seats.filter((s) => !s.isAudience).length;
    const hasHuman = seats.some((s) => !s.isBot);
    if (!meta || !meta.isPublic || players === 0 || !hasHuman || meta.phase === 'gameOver') {
      if (meta) await directory.removeLobby(meta.code);
      return;
    }
    const entry: LobbyRoom = {
      code: meta.code, hostId: meta.hostId, hostName: seatMap[meta.hostId]?.name ?? 'Host', players,
      maxPlayers: meta.maxPlayers, phase: meta.phase, createdAt: meta.createdAt,
      deckTotal: deckTotal(meta.config.deck), startingHandSize: meta.config.startingHandSize,
    };
    await directory.upsertLobby(entry);
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade') !== 'websocket') return Response.json({ error: 'Expected a WebSocket' }, { status: 426 });
    if (!this.store.meta()) return Response.json({ error: 'Room not found' }, { status: 404 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ uid: null } satisfies Attachment);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    const pending = this.helloInFlight.get(ws);
    if (pending) await pending;
    let data: unknown = null;
    try { data = typeof raw === 'string' ? JSON.parse(raw) : null; } catch { data = null; }
    const parsed = clientMessageSchema.safeParse(data);
    const uid = uidOf(ws);

    if (uid === null) {
      if (!parsed.success || parsed.data.type !== 'hello') { ws.close(CLOSE_UNAUTHORIZED, 'Say hello first'); return; }
      const hello = this.hello(ws, parsed.data.token).finally(() => this.helloInFlight.delete(ws));
      this.helloInFlight.set(ws, hello);
      await hello;
      return;
    }
    if (!parsed.success) {
      const id = (data as { id?: unknown } | null)?.id;
      if (typeof id === 'string') this.send(ws, { type: 'result', id, ok: false, error: 'Invalid message' });
      return;
    }
    if (parsed.data.type === 'hello') return; // already identified
    await this.dispatch(ws, uid, parsed.data);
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

  /** Rate-limit, run the action, reply, then tear down or sync the lobby and push state. */
  private async dispatch(ws: WebSocket, uid: string, msg: ActionMessage): Promise<void> {
    if (!this.store.meta()) { ws.close(CLOSE_ROOM_DELETED, 'Room deleted'); return; }
    let outcome: ActionOutcome;
    try {
      if (!consumeRate(this.ctx.storage.sql, uid, ACTION_RATE_KEYS[msg.action], Date.now())) {
        throw new ActionError('Too many requests - slow down');
      }
      outcome = runAction(this.store, uid, msg);
    } catch (err) {
      if (!(err instanceof ActionError)) console.error('Room action failed', msg.action, err);
      this.send(ws, { type: 'result', id: msg.id, ok: false, error: err instanceof ActionError ? err.message : 'Internal error' });
      return;
    }
    this.send(ws, { type: 'result', id: msg.id, ok: true });
    if (outcome === 'deleted') await this.deleteRoom();
    else if (outcome === 'changed') await this.changed();
  }

  /** After every change: lobby entry in sync, then a fresh snapshot to every member. */
  private async changed(): Promise<void> {
    await this.syncLobby();
    this.broadcastState();
  }

  /** Remove everything the room holds, free its code, and close every socket. */
  private async deleteRoom(): Promise<void> {
    const code = this.store.meta()?.code;
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
    if (code) await this.env.DIRECTORY.getByName(DIRECTORY_NAME).releaseCode(code);
    for (const ws of this.ctx.getWebSockets()) {
      try { ws.close(CLOSE_ROOM_DELETED, 'Room deleted'); } catch { /* already closed */ }
    }
  }

  async webSocketClose(ws: WebSocket, code: number): Promise<void> {
    const uid = uidOf(ws);
    try { ws.close(code === 1005 ? 1000 : code, 'Closed'); } catch { /* already closed */ }
    if (uid === null || !this.store.meta()) return;
    this.store.putLastSeen({ ...this.store.lastSeen(), [uid]: Date.now() });
    if (this.openSockets(ws).length === 0) await this.setDue('idle', nextIdleCheck(this.idleRoom(ws)));
    this.broadcastState(ws);
  }

  // ---- Alarm: one alarm at the earliest due-time across purposes ------------------------------

  private async setDue(purpose: DuePurpose, at: number | null): Promise<void> {
    const others = Object.fromEntries(Object.entries(this.store.due()).filter(([p]) => p !== purpose));
    const due: DueTimes = at === null ? others : { ...others, [purpose]: at };
    this.store.putDue(due);
    const times = Object.values(due);
    if (times.length === 0) await this.ctx.storage.deleteAlarm();
    else await this.ctx.storage.setAlarm(Math.min(...times));
  }

  async alarm(): Promise<void> {
    const now = Date.now();
    const due = this.store.due();
    for (const purpose of Object.keys(due) as DuePurpose[]) {
      if (due[purpose] > now || !this.store.meta()) continue;
      await this.setDue(purpose, null);
      if (purpose === 'idle') await this.reapIfIdle(now);
    }
    // The runtime drops the alarm once it fires, even when it fired early: re-arm for what is left.
    const remaining = Object.values(this.store.due());
    if (this.store.meta() && remaining.length !== 0) await this.ctx.storage.setAlarm(Math.min(...remaining));
  }

  private async reapIfIdle(now: number): Promise<void> {
    if (this.openSockets().length !== 0) { await this.setDue('idle', now + ROOM_IDLE_MS); return; }
    const room = this.idleRoom();
    if (isAbandoned(room, now)) await this.deleteRoom();
    else await this.setDue('idle', nextIdleCheck(room));
  }

  private idleRoom(exclude?: WebSocket): { createdAt: number | undefined; presence: Record<string, PresenceInfo> } {
    return { createdAt: this.store.meta()?.createdAt, presence: this.presence(exclude) };
  }

  // ---- Presence and snapshots -----------------------------------------------------------------

  /** Identified, still-open sockets, minus one that is closing. */
  private openSockets(exclude?: WebSocket): Array<{ ws: WebSocket; uid: string }> {
    return this.ctx.getWebSockets().flatMap((ws) => {
      const uid = uidOf(ws);
      return ws !== exclude && uid !== null && ws.readyState === WebSocket.OPEN ? [{ ws, uid }] : [];
    });
  }

  /** Online = a socket open after hello; otherwise the last close time (0 if never seen). */
  private presence(exclude?: WebSocket): Record<string, PresenceInfo> {
    const online = new Set(this.openSockets(exclude).map((s) => s.uid));
    const lastSeen = this.store.lastSeen();
    const now = Date.now();
    return Object.fromEntries(Object.keys(this.store.members()).map((uid) =>
      [uid, online.has(uid) ? { online: true, lastSeen: now } : { online: false, lastSeen: lastSeen[uid] ?? 0 }]));
  }

  /** The per-connection view for `uid`, or null for a non-member. Task 4 fills pub / hand / chatMuted. */
  private snapshotFor(uid: string, presence: Record<string, PresenceInfo>): StateMessage | null {
    const meta = this.store.meta();
    if (!meta || !this.store.members()[uid]) return null;
    const clientMeta: RoomMeta = {
      code: meta.code, hostId: meta.hostId, phase: meta.phase, maxPlayers: meta.maxPlayers, config: meta.config,
      ...(meta.paused !== undefined ? { paused: meta.paused } : {}),
    };
    const seats: SeatRow[] = Object.entries(this.store.seats())
      .map(([id, s]) => ({ id, ...s }))
      .sort((a, b) => a.seatIndex - b.seatIndex);
    return {
      type: 'state', meta: clientMeta, seats, pub: null, presence, hand: [], drawnPlayableCardId: null, chatMuted: [], now: Date.now(),
    };
  }

  /** Push a fresh snapshot to every member socket. Non-members get nothing until they join. */
  private broadcastState(exclude?: WebSocket): void {
    const presence = this.presence(exclude);
    for (const { ws, uid } of this.openSockets(exclude)) {
      const snapshot = this.snapshotFor(uid, presence);
      if (snapshot) this.send(ws, snapshot);
    }
  }

  private send(ws: WebSocket, msg: ServerMessage): void {
    try { ws.send(JSON.stringify(msg)); } catch { /* socket went away; webSocketClose cleans up */ }
  }
}

function uidOf(ws: WebSocket): string | null {
  return (ws.deserializeAttachment() as Attachment | null)?.uid ?? null;
}
