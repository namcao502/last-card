// Test helpers: unsigned Auth-emulator tokens, API calls through the worker, and a WebSocket reader.
import { exports } from 'cloudflare:workers';

export const PROJECT_ID = 'last-card-502';
const BASE = 'http://example.com';

function b64url(value: object): string {
  return btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export interface TokenClaims { sub: string; aud?: string; provider?: string }

/** An unsigned (alg none) token shaped like the Firebase Auth emulator's. */
export function emulatorToken({ sub, aud = PROJECT_ID, provider = 'google.com' }: TokenClaims): string {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: `https://securetoken.google.com/${aud}`, aud, sub, user_id: sub, iat: now, exp: now + 3600,
    firebase: { sign_in_provider: provider },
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
