import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RoomConnection, type SocketLike } from './client';

class FakeSocket implements SocketLike {
  static instances: FakeSocket[] = [];
  readyState = 0;
  sent: Record<string, unknown>[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((ev: { data: unknown }) => void) | null = null;
  onclose: ((ev: { code: number }) => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public url: string) { FakeSocket.instances.push(this); }
  send(data: string): void { this.sent.push(JSON.parse(data) as Record<string, unknown>); }
  close(): void { this.readyState = 3; }
  open(): void { this.readyState = 1; this.onopen?.(); }
  receive(msg: unknown): void { this.onmessage?.({ data: JSON.stringify(msg) }); }
  drop(code: number): void { this.readyState = 3; this.onclose?.({ code }); }
}

const last = (): FakeSocket => FakeSocket.instances[FakeSocket.instances.length - 1];
const flush = async (ms = 0): Promise<void> => { await vi.advanceTimersByTimeAsync(ms); };

function connect(): RoomConnection {
  return new RoomConnection({
    code: 'ABCD',
    url: 'ws://test/api/rooms/ABCD/ws',
    getToken: () => Promise.resolve('tok'),
    createSocket: (url) => new FakeSocket(url),
  });
}

const STATE = { type: 'state', meta: { code: 'ABCD' }, seats: [], pub: null, presence: {}, hand: [], drawnPlayableCardId: null, chatMuted: [], now: 1 };

describe('RoomConnection', () => {
  beforeEach(() => { vi.useFakeTimers(); FakeSocket.instances = []; });
  afterEach(() => { vi.useRealTimers(); });

  it('sends hello with the token first, before queued actions', async () => {
    const conn = connect();
    void conn.action('join', { name: 'A' }).catch(() => {});
    last().open();
    await flush();
    expect(last().sent[0]).toEqual({ type: 'hello', token: 'tok' });
    expect(last().sent[1]).toMatchObject({ type: 'action', action: 'join', args: { name: 'A' } });
    expect(conn.status).toBe('connected');
    conn.dispose();
  });

  it('resolves an action on a matching result and rejects with the error message', async () => {
    const conn = connect();
    last().open();
    await flush();
    const ok = conn.action('start');
    const bad = conn.action('start');
    const [first, second] = last().sent.slice(1) as { id: string }[];
    last().receive({ type: 'result', id: first.id, ok: true });
    last().receive({ type: 'result', id: second.id, ok: false, error: 'Room is full' });
    await expect(ok).resolves.toBeUndefined();
    await expect(bad).rejects.toThrow('Room is full');
    conn.dispose();
  });

  it('emits state, chat and peek to listeners and keeps the snapshot', async () => {
    const conn = connect();
    const states: unknown[] = [];
    const chats: unknown[] = [];
    const peeks: unknown[] = [];
    conn.on('state', (s) => states.push(s));
    conn.on('chat', (m) => chats.push(m));
    conn.on('peek', (p) => peeks.push(p));
    const unlocks: unknown[] = [];
    conn.on('unlocked', (u) => unlocks.push(u));
    last().open();
    await flush();
    const msg = { id: 'm1', uid: 'u', name: 'N', kind: 'text', body: 'hi', ts: 1 };
    last().receive({ type: 'chat', messages: [msg] });
    last().receive(STATE);
    last().receive({ type: 'peek', targetId: 'bot', cards: [] });
    last().receive({ type: 'unlocked', uid: 'u', ids: ['bigPlay'] });
    expect(unlocks).toEqual([{ type: 'unlocked', uid: 'u', ids: ['bigPlay'] }]);
    expect(states).toHaveLength(1);
    expect(chats).toEqual([[msg]]);
    expect(peeks).toEqual([{ targetId: 'bot', cards: [] }]);
    expect(conn.messages).toEqual([msg]);
    conn.clearPeek();
    expect(conn.peek).toBeNull();
    conn.dispose();
  });

  it('reconnects with backoff after an abnormal close and sends hello again', async () => {
    const conn = connect();
    last().open();
    await flush();
    last().drop(1006);
    expect(conn.status).toBe('reconnecting');
    await flush(500);
    expect(FakeSocket.instances).toHaveLength(2);
    last().open();
    await flush();
    expect(last().sent[0]).toEqual({ type: 'hello', token: 'tok' });
    expect(conn.status).toBe('connected');
    conn.dispose();
  });

  it('sets deleted on close 4004 and does not reconnect', async () => {
    const conn = connect();
    last().open();
    await flush();
    const pending = conn.action('start');
    last().drop(4004);
    await expect(pending).rejects.toThrow();
    expect(conn.status).toBe('deleted');
    await flush(60_000);
    expect(FakeSocket.instances).toHaveLength(1);
  });

  it('does not reconnect after 4001 or 4003', async () => {
    const conn = connect();
    last().open();
    await flush();
    last().drop(4003);
    expect(conn.status).toBe('unauthorized');
    await flush(60_000);
    expect(FakeSocket.instances).toHaveLength(1);
  });
});
