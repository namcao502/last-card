import { readHidePhoto } from '@/lib/avatar';
import type { ReasonDetails } from '@last-card/engine';
import {
  CLOSE_FORBIDDEN, CLOSE_ROOM_DELETED, CLOSE_UNAUTHORIZED,
  type Action, type ActionName, type ChatMsg, type Peek, type ServerErrorCode, type ServerMessage, type StateMessage, type UnlockedMessage,
} from '@last-card/protocol';

export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'deleted' | 'unauthorized' | 'closed';
export type ActionArgs<K extends ActionName> = Extract<Action, { action: K }>['args'];

/** The slice of WebSocket the client uses; tests supply a fake. */
export interface SocketLike {
  readyState: number;
  send(data: string): void;
  close(code?: number): void;
  onopen: (() => void) | null;
  onmessage: ((ev: { data: unknown }) => void) | null;
  onclose: ((ev: { code: number }) => void) | null;
  onerror: (() => void) | null;
}

export interface RoomConnectionOptions {
  code: string;
  getToken: () => Promise<string>;
  url?: string;
  createSocket?: (url: string) => SocketLike;
}

interface RoomEvents {
  state: StateMessage;
  chat: readonly ChatMsg[];
  peek: Peek | null;
  unlocked: UnlockedMessage;
  status: ConnectionStatus;
}

interface PendingAction {
  payload: string;
  sent: boolean;
  resolve: () => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

const BACKOFF_BASE_MS = 500;
const BACKOFF_MAX_MS = 10_000;
const ACTION_TIMEOUT_MS = 15_000;
const MAX_MESSAGES = 200;

/** Maps a server error message to the Firebase-style code the lobby error mapper reads. */
function codeFor(message: string): string | undefined {
  if (message === 'Room not found') return 'not-found';
  if (message === 'Game already started') return 'failed-precondition';
  if (message === 'Room is full' || message === 'Spectator limit reached') return 'resource-exhausted';
  return undefined;
}

/** `code` is the Firebase-style key CreateJoin reads; `reasonCode`/`details` are the server's stable translation key. */
export class RealtimeError extends Error {
  constructor(message: string, readonly code?: string, readonly reasonCode?: ServerErrorCode, readonly details?: ReasonDetails) {
    super(message);
    this.name = 'RealtimeError';
  }
}

function defaultUrl(code: string): string {
  return `${location.origin.replace(/^http/, 'ws')}/api/rooms/${code}/ws`;
}

/** One room WebSocket: hello handshake, action promises, reconnect with backoff, and a state snapshot. */
export class RoomConnection {
  status: ConnectionStatus = 'connecting';
  state: StateMessage | null = null;
  messages: readonly ChatMsg[] = [];
  peek: Peek | null = null;
  /** Server clock minus local clock, refreshed on every state push. */
  clockOffsetMs = 0;

  private socket: SocketLike | null = null;
  private attempt = 0;
  private seq = 0;
  private disposed = false;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly pending = new Map<string, PendingAction>();
  private readonly listeners = new Map<keyof RoomEvents, Set<(value: never) => void>>();
  private readonly anyListeners = new Set<() => void>();
  private readonly url: string;

  constructor(private readonly opts: RoomConnectionOptions) {
    this.url = opts.url ?? defaultUrl(opts.code);
    this.open();
  }

  on<K extends keyof RoomEvents>(event: K, listener: (value: RoomEvents[K]) => void): () => void {
    const set = this.listeners.get(event) ?? new Set();
    set.add(listener as (value: never) => void);
    this.listeners.set(event, set);
    return () => { set.delete(listener as (value: never) => void); };
  }

  /** Fires after any change to status, state, messages or peek (for useSyncExternalStore). */
  readonly subscribe = (listener: () => void): (() => void) => {
    this.anyListeners.add(listener);
    return () => { this.anyListeners.delete(listener); };
  };

  action<K extends ActionName>(name: K, args?: ActionArgs<K>): Promise<void> {
    if (this.status === 'deleted') return Promise.reject(new RealtimeError('Room not found', 'not-found'));
    if (this.status === 'unauthorized' || this.status === 'closed') return Promise.reject(new RealtimeError('Not connected'));
    const id = `a${++this.seq}`;
    const payload = JSON.stringify({ type: 'action', id, action: name, args: args ?? {} });
    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => this.settle(id, new RealtimeError('Request timed out')), ACTION_TIMEOUT_MS);
      this.pending.set(id, { payload, sent: false, resolve, reject, timer });
      if (this.status === 'connected') this.flush();
    });
  }

  clearPeek(): void {
    if (this.peek === null) return;
    this.peek = null;
    this.emit('peek', null);
  }

  dispose(): void {
    this.disposed = true;
    if (this.reconnectTimer !== null) clearTimeout(this.reconnectTimer);
    this.rejectAll(new RealtimeError('Connection closed'), false);
    const socket = this.socket;
    this.socket = null;
    socket?.close(1000);
    this.setStatus('closed');
  }

  private open(): void {
    this.reconnectTimer = null;
    this.setStatus(this.attempt === 0 ? 'connecting' : 'reconnecting');
    const socket = (this.opts.createSocket ?? ((u: string) => new WebSocket(u) as unknown as SocketLike))(this.url);
    this.socket = socket;
    socket.onopen = () => { void this.hello(socket); };
    socket.onmessage = (ev) => { if (socket === this.socket) this.receive(ev.data); };
    socket.onclose = (ev) => { if (socket === this.socket) this.closed(ev.code); };
    socket.onerror = () => { /* a close event always follows */ };
  }

  private async hello(socket: SocketLike): Promise<void> {
    let token: string;
    try { token = await this.opts.getToken(); } catch { socket.close(); return; }
    if (socket !== this.socket || this.disposed) return;
    // Sent only when set, so the common hello stays {type, token}.
    socket.send(JSON.stringify({ type: 'hello', token, ...(readHidePhoto() ? { hidePhoto: true } : {}) }));
    this.setStatus('connected');
    this.flush();
  }

  private flush(): void {
    for (const entry of this.pending.values()) {
      if (entry.sent) continue;
      entry.sent = true;
      this.socket?.send(entry.payload);
    }
  }

  private receive(data: unknown): void {
    if (typeof data !== 'string') return;
    let msg: ServerMessage;
    try { msg = JSON.parse(data) as ServerMessage; } catch { return; }
    this.attempt = 0;
    switch (msg.type) {
      case 'state': this.state = msg; this.clockOffsetMs = msg.now - Date.now(); this.emit('state', msg); break;
      case 'chat': this.addChat(msg.messages); break;
      case 'peek': this.peek = { targetId: msg.targetId, cards: msg.cards }; this.emit('peek', this.peek); break;
      case 'unlocked': this.emit('unlocked', msg); break;
      case 'result': this.settle(msg.id, msg.ok ? null : new RealtimeError(msg.error ?? 'Request failed', codeFor(msg.error ?? ''), msg.code, msg.details)); break;
    }
  }

  private addChat(incoming: readonly ChatMsg[]): void {
    const known = new Set(this.messages.map((m) => m.id));
    const fresh = incoming.filter((m) => !known.has(m.id));
    if (fresh.length !== 0) this.messages = [...this.messages, ...fresh].slice(-MAX_MESSAGES);
    this.emit('chat', incoming);
  }

  private settle(id: string, err: Error | null): void {
    const entry = this.pending.get(id);
    if (!entry) return;
    clearTimeout(entry.timer);
    this.pending.delete(id);
    if (err) entry.reject(err); else entry.resolve();
  }

  private rejectAll(err: Error, onlySent: boolean): void {
    for (const [id, entry] of [...this.pending]) {
      if (!onlySent || entry.sent) this.settle(id, err);
    }
  }

  private closed(code: number): void {
    this.socket = null;
    if (code === CLOSE_ROOM_DELETED) {
      this.rejectAll(new RealtimeError('Room not found', 'not-found'), false);
      this.setStatus('deleted');
      return;
    }
    if (code === CLOSE_UNAUTHORIZED || code === CLOSE_FORBIDDEN) {
      const err = new RealtimeError('Unauthorized', code === CLOSE_FORBIDDEN ? 'permission-denied' : 'unauthenticated');
      this.rejectAll(err, false);
      this.setStatus('unauthorized');
      return;
    }
    this.rejectAll(new RealtimeError('Connection lost'), true);
    this.setStatus('reconnecting');
    const delay = Math.min(BACKOFF_BASE_MS * 2 ** this.attempt, BACKOFF_MAX_MS);
    this.attempt += 1;
    this.reconnectTimer = setTimeout(() => this.open(), delay);
  }

  private setStatus(status: ConnectionStatus): void {
    if (this.status === status) return;
    this.status = status;
    this.emit('status', status);
  }

  private emit<K extends keyof RoomEvents>(event: K, value: RoomEvents[K]): void {
    for (const l of this.listeners.get(event) ?? []) (l as (v: RoomEvents[K]) => void)(value);
    for (const l of [...this.anyListeners]) l();
  }
}
