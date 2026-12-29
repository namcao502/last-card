// One Durable Object per room code: room records in SQLite-backed KV, presence = open hibernatable WebSockets.
import { DurableObject } from 'cloudflare:workers';
import { activeId, colorsOf, deckTotal, type GameState, type RuleConfig } from '@last-card/engine';
import {
  clientMessageSchema, CLOSE_FORBIDDEN, CLOSE_ROOM_DELETED, CLOSE_UNAUTHORIZED,
  type AchievementId, type ActionMessage, type ChatMsg, type LobbyRoom, type PresenceInfo, type RoomMeta, type SeatRow, type ServerMessage, type StateMessage,
} from '@last-card/protocol';
import { gameFacts, liveSignature } from './achievements';
import { HttpError, verifyIdToken } from './auth';
import { DIRECTORY_NAME } from './directory';
import { botStep, gameEndsAt, offlineStep, planTurn, publicState, timeoutStep, timeUpStep } from './game';
import { isAbandoned, nextIdleCheck, ROOM_IDLE_MS } from './lifecycle';
import { consumeRate, RATE_LIMIT_TABLE_SQL } from './ratelimit';
import { ACTION_RATE_KEYS, ActionError, NO_LOOK, runAction, withSeatLook, type ActionResult, type SeatLook } from './room-actions';
import { NOT_LISTED, RoomStore, type DueTimes, type RoomRecord, type SeatRecord } from './room-store';
import { countedHumans, gameResults } from './stats';

export type { RoomRecord, SeatRecord, ParticipantRecord } from './room-store';

// chatSent: this socket already got the chat history (sent once, before its first state as a member).
// look: the photo and badge this socket's user shows at the table (absent on sockets opened before it existed).
interface Attachment { uid: string | null; look?: SeatLook; chatSent?: boolean }
export interface InitRoomArgs { code: string; hostId: string; hostName: string; config: RuleConfig; isPublic: boolean }

/** Alarm purposes: idle reap, game time limit, bot move, turn deadline, offline-on-turn grace. */
type DuePurpose = 'idle' | 'clock' | 'bot' | 'turn' | 'grace';
const TURN_PURPOSES: readonly DuePurpose[] = ['clock', 'bot', 'turn', 'grace'];

function randomSeed(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
}

export class RoomDO extends DurableObject<Env> {
  private readonly store: RoomStore;
  // A hello still verifying (remote JWKS fetch); later messages on that socket wait for it.
  private readonly helloInFlight = new Map<WebSocket, Promise<void>>();

  // Live-achievement signature last sent per player. Lost on hibernation: the repeated request unlocks nothing new.
  private readonly liveSent = new Map<string, string>();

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

  /** The room's public lobby entry, or null while it is not listed: private, finished, or without a human player. */
  private lobbyEntry(meta: RoomRecord): LobbyRoom | null {
    const seatMap = this.store.seats();
    const seats = Object.values(seatMap);
    const players = seats.filter((s) => !s.isAudience).length;
    const hasHuman = seats.some((s) => !s.isBot);
    if (!meta.isPublic || players === 0 || !hasHuman || meta.phase === 'gameOver') return null;
    return {
      code: meta.code, hostId: meta.hostId, hostName: seatMap[meta.hostId]?.name ?? 'Host', players,
      maxPlayers: meta.maxPlayers, phase: meta.phase, createdAt: meta.createdAt,
      deckTotal: deckTotal(meta.config.deck, meta.config.colors), startingHandSize: meta.config.startingHandSize,
      colors: colorsOf(meta.config).length,
      bots: seats.filter((s) => s.isBot && !s.isAudience && s.status === 'active').length, lateJoin: meta.lateJoin !== false,
    };
  }

  /**
   * Tell the directory when the room's lobby entry changed. Every room shares that one object and most moves change
   * nothing in the entry, so the last one sent is kept. A failure is logged and sent again at the next change of the
   * room: the list being behind must not keep the players from their new state.
   */
  private async syncLobby(): Promise<void> {
    const meta = this.store.meta();
    if (!meta) return;
    const entry = this.lobbyEntry(meta);
    const sent = entry ? JSON.stringify(entry) : NOT_LISTED;
    if (this.store.lobbySent() === sent) return;
    // Before the call, not after: a change handled while it is in flight compares with this entry.
    this.store.putLobbySent(sent);
    const directory = this.env.DIRECTORY.getByName(DIRECTORY_NAME);
    try {
      if (entry) await directory.upsertLobby(entry);
      else await directory.removeLobby(meta.code);
    } catch (err) {
      console.error('Lobby sync failed', err);
      if (this.store.lobbySent() === sent) this.store.putLobbySent(undefined);
    }
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade') !== 'websocket') return Response.json({ error: 'Expected a WebSocket' }, { status: 426 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    if (!this.store.meta()) {
      // A browser cannot read the status of a refused upgrade: accept, then close with the reason.
      server.accept();
      server.close(CLOSE_ROOM_DELETED, 'Room not found');
      return new Response(null, { status: 101, webSocket: client });
    }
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
      const hello = this.hello(ws, parsed.data.token, parsed.data.hidePhoto === true).finally(() => this.helloInFlight.delete(ws));
      this.helloInFlight.set(ws, hello);
      await hello;
      return;
    }
    if (!parsed.success) {
      const id = (data as { id?: unknown } | null)?.id;
      if (typeof id === 'string') this.send(ws, { type: 'result', id, ok: false, error: 'Invalid message', code: 'invalidMessage' });
      return;
    }
    if (parsed.data.type === 'hello') return; // already identified
    await this.dispatch(ws, uid, parsed.data);
  }

  private async hello(ws: WebSocket, token: string, hidePhoto: boolean): Promise<void> {
    let uid: string;
    let look: SeatLook;
    try {
      const user = await verifyIdToken(token, this.env);
      uid = user.uid;
      look = { photoUrl: hidePhoto ? null : user.photoUrl, badge: await this.badgeOf(uid) };
      ws.serializeAttachment({ uid, look } satisfies Attachment);
    } catch (err) {
      const forbidden = err instanceof HttpError && err.status === 403;
      ws.close(forbidden ? CLOSE_FORBIDDEN : CLOSE_UNAUTHORIZED, forbidden ? 'Sign in with Google to play' : 'Unauthorized');
      return;
    }
    // The host seat is created over HTTP without a photo, and a returning player may have changed the preference.
    const seats = this.store.seats();
    const updated = withSeatLook(seats, uid, look);
    if (updated !== seats) this.store.putSeats(updated);
    this.broadcastState();
  }

  /** A badge is decoration: when the directory cannot be reached the player still gets in, without it. */
  private async badgeOf(uid: string): Promise<SeatLook['badge']> {
    try {
      return await this.env.DIRECTORY.getByName(DIRECTORY_NAME).badge(uid);
    } catch (err) {
      console.error('Badge lookup failed', err);
      return null;
    }
  }

  /** Rate-limit, run the action, reply, then tear down or sync the lobby and push state. */
  private async dispatch(ws: WebSocket, uid: string, msg: ActionMessage): Promise<void> {
    if (!this.store.meta()) { ws.close(CLOSE_ROOM_DELETED, 'Room deleted'); return; }
    let result: ActionResult;
    try {
      if (!consumeRate(this.ctx.storage.sql, uid, ACTION_RATE_KEYS[msg.action], Date.now())) {
        throw new ActionError('Too many requests - slow down', 'rateLimited');
      }
      result = runAction(this.store, uid, msg, { now: Date.now(), newSeed: randomSeed, look: lookOf(ws) });
    } catch (err) {
      if (!(err instanceof ActionError)) console.error('Room action failed', msg.action, err);
      const failure = err instanceof ActionError
        ? { error: err.message, code: err.code, details: err.details }
        : { error: 'Internal error', code: 'internalError' as const };
      this.send(ws, { type: 'result', id: msg.id, ok: false, ...failure });
      return;
    }
    this.send(ws, { type: 'result', id: msg.id, ok: true });
    if (result.outcome === 'deleted') { await this.deleteRoom(); return; }
    if (result.peek) this.sendToUid(uid, { type: 'peek', ...result.peek });
    if (result.chat) this.broadcastChat(result.chat);
    if (result.outcome === 'changed') await this.changed();
  }

  /** After every change: lobby entry in sync, then a fresh snapshot to every member. */
  private async changed(): Promise<void> {
    if (this.store.takeGameDirty()) await this.scheduleTurn(true);
    await this.recordResult();
    await this.syncLobby();
    this.broadcastState();
    await this.announceLiveUnlocks();
  }

  /** Achievements a move completes mid-game: saved right away and announced to the whole room. */
  private async announceLiveUnlocks(): Promise<void> {
    const game = this.store.game();
    const tally = this.store.gameTally();
    if (!game || !tally || game.phase === 'gameOver') return; // a finished game goes through recordResult
    const due = countedHumans(game)
      .map((p) => ({ uid: p.id, facts: gameFacts(game, tally, p.id) }))
      .map((row) => ({ ...row, signature: `${game.seed}/${liveSignature(row.facts)}` }))
      .filter((row) => this.liveSent.get(row.uid) !== row.signature);
    if (due.length === 0) return;
    for (const { uid, signature } of due) this.liveSent.set(uid, signature);
    let unlocked: Record<string, AchievementId[]>;
    try {
      unlocked = await this.env.DIRECTORY.getByName(DIRECTORY_NAME).unlockLive(due.map(({ uid, facts }) => ({ uid, facts })));
    } catch (err) {
      // Not worth failing the move: recordResult unlocks it at the end of the game.
      console.error('Live achievements failed', err);
      return;
    }
    this.store.addGameUnlocks(game.seed, unlocked);
    const members = this.store.members();
    for (const [uid, ids] of Object.entries(unlocked)) {
      for (const s of this.openSockets()) if (members[s.uid]) this.send(s.ws, { type: 'unlocked', uid, ids });
    }
  }

  /** A game that just ended goes to the leaderboard and achievements once (the seed marks it recorded). */
  private async recordResult(): Promise<void> {
    const game = this.store.game();
    if (!game || game.phase !== 'gameOver' || this.store.statsRecorded() === game.seed) return;
    this.store.putStatsRecorded(game.seed);
    const rows = gameResults(game, this.store.seats());
    const tally = this.store.gameTally();
    if (!rows || !tally) return;
    const recorded = rows.map((r) => ({ ...r, facts: gameFacts(game, tally, r.uid) }));
    const byUid = await this.env.DIRECTORY.getByName(DIRECTORY_NAME).recordGame(recorded);
    this.store.addGameUnlocks(game.seed, byUid);
  }

  /** Arm bot / turn / grace timers for whoever is on turn. `restamp`: a committed action starts a fresh deadline. */
  private async scheduleTurn(restamp: boolean): Promise<void> {
    const online = new Set(this.openSockets().map((s) => s.uid));
    const plan = planTurn(this.store.game(), this.store.meta()?.paused === true, (id) => online.has(id),
      Date.now(), restamp ? null : this.store.turnDeadline());
    this.store.putTurnDeadline(plan.deadline);
    await this.setDues({ clock: gameEndsAt(this.store), bot: plan.bot, turn: plan.turn, grace: plan.grace });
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
    // The player on turn just went offline: arm the grace that skips / forfeits them.
    const game = this.store.game();
    if (game && activeId(game) === uid && !this.openSockets(ws).some((s) => s.uid === uid)) await this.scheduleTurn(false);
    this.broadcastState(ws);
  }

  // ---- Alarm: one alarm at the earliest due-time across purposes ------------------------------

  private async setDue(purpose: DuePurpose, at: number | null): Promise<void> {
    await this.setDues({ [purpose]: at });
  }

  /** Set (number) or clear (null) several due-times, then arm the alarm at the earliest left. */
  private async setDues(changes: Partial<Record<DuePurpose, number | null>>): Promise<void> {
    const kept = Object.entries(this.store.due()).filter(([p]) => !(p in changes));
    const set = Object.entries(changes).filter((e): e is [string, number] => e[1] !== null);
    const due: DueTimes = Object.fromEntries([...kept, ...set]);
    this.store.putDue(due);
    const times = Object.values(due);
    if (times.length === 0) await this.ctx.storage.deleteAlarm();
    else await this.ctx.storage.setAlarm(Math.min(...times));
  }

  async alarm(): Promise<void> {
    const now = Date.now();
    for (const purpose of ['idle', ...TURN_PURPOSES] as const) {
      // Re-read each time: an earlier handler may have re-planned the turn timers.
      const at = this.store.due()[purpose];
      if (at === undefined || at > now || !this.store.meta()) continue;
      // reapIfIdle and changed() re-plan the timer that fired; only a timer that did nothing is cleared here.
      if (purpose === 'idle') await this.reapIfIdle(now);
      else if (this.driveTurn(purpose, now)) await this.changed();
      else await this.setDue(purpose, null);
    }
    // The runtime drops the alarm once it fires, even when it fired early: re-arm for what is left, unless a step did.
    const remaining = Object.values(this.store.due());
    if (this.store.meta() && remaining.length !== 0 && await this.ctx.storage.getAlarm() === null) await this.ctx.storage.setAlarm(Math.min(...remaining));
  }

  /** One timer-driven step; true when the game changed. Paused or finished games are left alone by the steps. */
  private driveTurn(purpose: Exclude<DuePurpose, 'idle'>, now: number): boolean {
    if (purpose === 'clock') return timeUpStep(this.store);
    if (purpose === 'bot') return botStep(this.store);
    const game = this.store.game();
    const actorId = game ? activeId(game) : null;
    const online = actorId !== null && this.openSockets().some((s) => s.uid === actorId);
    if (purpose === 'turn' && online) return timeoutStep(this.store);
    return online ? false : offlineStep(this.store, now);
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

  /** The per-connection view for `uid`, or null for a non-member. Only `uid`'s own hand is included. */
  private snapshotFor(uid: string, presence: Record<string, PresenceInfo>): StateMessage | null {
    const meta = this.store.meta();
    if (!meta || !this.store.members()[uid]) return null;
    const game = this.store.game();
    const clientMeta: RoomMeta = {
      code: meta.code, hostId: meta.hostId, phase: meta.phase, maxPlayers: meta.maxPlayers, config: meta.config,
      isPublic: meta.isPublic, lateJoin: meta.lateJoin !== false,
      ...myResultFor(meta.phase === 'gameOver' ? game : undefined, this.store.seats(), uid),
      ...this.unlocksOf(game),
      ...(meta.paused !== undefined ? { paused: meta.paused } : {}),
    };
    const seats: SeatRow[] = Object.entries(this.store.seats())
      .map(([id, s]) => ({ id, ...s }))
      .sort((a, b) => a.seatIndex - b.seatIndex);
    const me = game?.players.find((p) => p.id === uid);
    const drawn = game?.drawnPlayable;
    return {
      type: 'state', meta: clientMeta, seats, presence,
      pub: game ? publicState(game, this.store.turnDeadline(), gameEndsAt(this.store)) : null,
      hand: me?.hand ?? [],
      drawnPlayableCardId: drawn && drawn.playerId === uid ? drawn.cardId : null,
      chatMuted: Object.keys(this.store.chatMuted()),
      now: Date.now(),
    };
  }

  /** Achievements the finished game unlocked (see RoomMeta.unlocked). */
  private unlocksOf(game: GameState | undefined): Pick<RoomMeta, 'unlocked'> {
    if (game?.phase !== 'gameOver') return {};
    const unlocks = this.store.gameUnlocks();
    const byUid = unlocks?.seed === game.seed ? unlocks.byUid : {};
    return Object.keys(byUid).length !== 0 ? { unlocked: byUid } : {};
  }

  /** Push a fresh snapshot to every member socket; a socket new to membership gets the chat history first. */
  private broadcastState(exclude?: WebSocket): void {
    const presence = this.presence(exclude);
    for (const { ws, uid } of this.openSockets(exclude)) {
      const snapshot = this.snapshotFor(uid, presence);
      const chatSent = (ws.deserializeAttachment() as Attachment | null)?.chatSent === true;
      if (snapshot && !chatSent) {
        this.send(ws, { type: 'chat', messages: this.store.chat() });
        ws.serializeAttachment({ uid, look: lookOf(ws), chatSent: true } satisfies Attachment);
      } else if (!snapshot && chatSent) {
        ws.serializeAttachment({ uid, look: lookOf(ws) } satisfies Attachment); // left the room: a rejoin gets the history again
      }
      if (snapshot) this.send(ws, snapshot);
    }
  }

  /** A new chat line to every member socket that already has the history. */
  private broadcastChat(msg: ChatMsg): void {
    const members = this.store.members();
    for (const { ws, uid } of this.openSockets()) {
      const chatSent = (ws.deserializeAttachment() as Attachment | null)?.chatSent === true;
      if (members[uid] && chatSent) this.send(ws, { type: 'chat', messages: [msg] });
    }
  }

  /** Every open socket of one user (a user may have several tabs). */
  private sendToUid(uid: string, msg: ServerMessage): void {
    for (const s of this.openSockets()) if (s.uid === uid) this.send(s.ws, msg);
  }

  private send(ws: WebSocket, msg: ServerMessage): void {
    try { ws.send(JSON.stringify(msg)); } catch { /* socket went away; webSocketClose cleans up */ }
  }
}

/** The viewer's leaderboard outcome for a finished game they played (see RoomMeta.myResult). */
function myResultFor(game: GameState | undefined, seats: Record<string, SeatRecord>, uid: string): Pick<RoomMeta, 'myResult'> {
  if (!game || !game.players.some((p) => p.id === uid && !p.isBot)) return {};
  const row = gameResults(game, seats)?.find((r) => r.uid === uid);
  return { myResult: row ? (row.won ? 'won' : 'lost') : 'notCounted' };
}

function lookOf(ws: WebSocket): SeatLook {
  return (ws.deserializeAttachment() as Attachment | null)?.look ?? NO_LOOK;
}

function uidOf(ws: WebSocket): string | null {
  return (ws.deserializeAttachment() as Attachment | null)?.uid ?? null;
}
