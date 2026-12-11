// Test helpers: unsigned Auth-emulator tokens, API calls through the worker, and a WebSocket reader.
import { exports } from 'cloudflare:workers';
import type { LobbyRoom, ResultMessage, ServerMessage, StateMessage } from '@last-card/protocol';

export const PROJECT_ID = 'last-card-502';
const BASE = 'http://example.com';

function b64url(value: object): string {
  return btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export interface TokenClaims { sub: string; aud?: string; provider?: string; picture?: unknown }

/** An unsigned (alg none) token shaped like the Firebase Auth emulator's. */
export function emulatorToken({ sub, aud = PROJECT_ID, provider = 'google.com', picture }: TokenClaims): string {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: `https://securetoken.google.com/${aud}`, aud, sub, user_id: sub, iat: now, exp: now + 3600,
    firebase: { sign_in_provider: provider },
    ...(picture !== undefined ? { picture } : {}),
  };
  return `${b64url({ alg: 'none', typ: 'JWT' })}.${b64url(payload)}.`;
}

export function api(path: string, init: RequestInit & { token?: string } = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.token) headers.set('Authorization', `Bearer ${init.token}`);
  return exports.default.fetch(new Request(`${BASE}${path}`, { ...init, headers }));
}

export async function createRoom(uid: string, body: object = {}): Promise<Response> {
  return api('/api/rooms', { method: 'POST', token: emulatorToken({ sub: uid }), body: JSON.stringify(body) });
}

export type SocketEvent = { kind: 'message'; data: unknown } | { kind: 'close'; code: number };

/** Open a room WebSocket and queue its messages/close for `next()`. */
export async function openSocket(code: string): Promise<{ ws: WebSocket; next: () => Promise<SocketEvent> }> {
  const res = await api(`/api/rooms/${code}/ws`, { headers: { Upgrade: 'websocket' } });
  const ws = res.webSocket;
  if (!ws) throw new Error(`No WebSocket (status ${res.status})`);
  ws.accept();
  const queue: SocketEvent[] = [];
  const waiters: Array<(e: SocketEvent) => void> = [];
  const push = (e: SocketEvent): void => {
    const waiter = waiters.shift();
    if (waiter) waiter(e); else queue.push(e);
  };
  ws.addEventListener('message', (e) => push({ kind: 'message', data: JSON.parse(e.data as string) }));
  ws.addEventListener('close', (e) => push({ kind: 'close', code: e.code }));
  const next = (): Promise<SocketEvent> => {
    const queued = queue.shift();
    return queued ? Promise.resolve(queued) : new Promise((resolve) => waiters.push(resolve));
  };
  return { ws, next };
}

export interface RoomClient {
  uid: string;
  ws: WebSocket;
  /** Send an action and resolve with its `result` reply. */
  act: (action: string, args?: object) => Promise<ResultMessage>;
  /** The newest state that satisfies `pred` (already received or the next one to arrive). */
  waitState: (pred?: (s: StateMessage) => boolean) => Promise<StateMessage>;
  closed: Promise<number>;
  /** Every server message, in arrival order. */
  received: ServerMessage[];
}

/** Open a socket, say hello as `uid`; members also wait for their first state. */
export async function connect(code: string, uid: string, opts: { member?: boolean; picture?: string; hidePhoto?: boolean } = {}): Promise<RoomClient> {
  const res = await api(`/api/rooms/${code}/ws`, { headers: { Upgrade: 'websocket' } });
  const ws = res.webSocket;
  if (!ws) throw new Error(`No WebSocket (status ${res.status})`);
  ws.accept();
  let last: StateMessage | null = null;
  const received: ServerMessage[] = [];
  let seq = 0;
  const results = new Map<string, (r: ResultMessage) => void>();
  const stateWaiters: Array<{ pred: (s: StateMessage) => boolean; resolve: (s: StateMessage) => void }> = [];
  let onClose: (code: number) => void = () => undefined;
  const closed = new Promise<number>((resolve) => { onClose = resolve; });
  ws.addEventListener('close', (e) => onClose(e.code));
  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data as string) as ServerMessage;
    received.push(msg);
    if (msg.type === 'result') results.get(msg.id)?.(msg);
    if (msg.type !== 'state') return;
    last = msg;
    for (const w of stateWaiters.filter((x) => x.pred(msg))) {
      stateWaiters.splice(stateWaiters.indexOf(w), 1);
      w.resolve(msg);
    }
  });
  const client: RoomClient = {
    uid, ws, closed, received,
    act: (action, args = {}) => new Promise((resolve) => {
      const id = `r${++seq}`;
      results.set(id, resolve);
      ws.send(JSON.stringify({ type: 'action', id, action, args }));
    }),
    waitState: (pred = () => true) => {
      if (last && pred(last)) return Promise.resolve(last);
      return new Promise((resolve) => stateWaiters.push({ pred, resolve }));
    },
  };
  const hello = { type: 'hello', token: emulatorToken({ sub: uid, picture: opts.picture }), hidePhoto: opts.hidePhoto };
  ws.send(JSON.stringify(hello));
  if (opts.member) await client.waitState();
  return client;
}

export async function newRoomCode(uid: string, body: object = { name: 'Host' }): Promise<string> {
  return (await (await createRoom(uid, body)).json<{ code: string }>()).code;
}

export async function lobbyEntry(code: string): Promise<LobbyRoom | undefined> {
  const res = await api('/api/lobbies', { token: emulatorToken({ sub: 'browser' }) });
  return (await res.json<LobbyRoom[]>()).find((l) => l.code === code);
}
